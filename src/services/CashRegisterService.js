const { BusinessRuleError } = require('../domain/BusinessRuleError');
// HU-19 · Registrar devolución
const { Refund, REFUND_PERIOD_DAYS } = require('../domain/Refund');
// HU-20 · Realizar el arqueo
const { CashCount } = require('../domain/CashCount');

const MANAGER = 'encargado'; // HU-20: quien revisa las incidencias del arqueo (RN-10, P-18)

/** Texto de cada rechazo de la HU-19; los de CA2 y CA4 son los de sus criterios. */
const REFUND_REASONS = {
  NO_TICKET: 'El ticket es obligatorio para todos los clientes',
  INVALID_DATA: 'Faltan datos de la devolución o no son válidos',
  EXPIRED: `Han pasado más de ${REFUND_PERIOD_DAYS} días desde la compra`,
  FRESH_NOT_DEFECTIVE: 'Los productos frescos sin defecto no admiten devolución',
  TOO_MANY: 'No se puede devolver más de lo vendido',
};

/** Fecha y hora local con el formato de los datos: '2026-12-09T18:00:00'. */
function formatLocal(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    + `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** @returns {boolean} true si las líneas de la petición tienen la forma esperada. */
function hasValidLines(lines) {
  return Array.isArray(lines) && lines.length > 0 && lines.every((line) => line
    && typeof line.product === 'string'
    && Number.isInteger(line.quantity) && line.quantity > 0
    && (line.defective === undefined || typeof line.defective === 'boolean'));
}

/**
 * Casos de uso de la caja (SDD 2.2, ServicioCaja):
 * - HU-19: registrar una devolución (CU-18). Localiza la venta por el ticket, comprueba el
 *   plazo y deja constancia de quién, dónde y cuándo; las reglas están en la clase Refund.
 * - HU-20: realizar el arqueo (CU-19). Coordina las cajas, los empleados, el repositorio de
 *   ventas y los avisos; el descuadre y si es incidencia los calcula el Arqueo (CashCount).
 */
class CashRegisterService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.products
   *   Productos, con su id y si son frescos (HU-19).
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.registers
   *   Cajas, con su número como id.
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.employees
   *   Empleados.
   * @param {import('../repositories/SalesRepository').SalesRepository} dependencies.sales
   *   Ventas, devoluciones y arqueos (RepositorioVentas).
   * @param {{registerPendingNotice: function(string, string): void}} dependencies.notices
   *   Servicio de avisos (HU-20).
   * @param {{now: function(): Date}} dependencies.clock Reloj del sistema.
   */
  constructor({
    products, registers, employees, sales, notices, clock,
  }) {
    this.products = products;
    this.registers = registers;
    this.employees = employees;
    this.sales = sales;
    this.notices = notices;
    this.clock = clock;
  }

  // ---------------------------------------------------------------------------------
  // HU-19 · Registrar devolución (CU-18)
  // ---------------------------------------------------------------------------------

  /**
   * Registra una devolución (SDD 2.4, ServicioCaja.registrarDevolucion; CU-18).
   *
   * @param {object} request Solicitud: ticket, register, cashier y
   *   lines [{ product, quantity, defective }].
   * @returns {Refund} La devolución registrada, con su id, el importe y el medio de reembolso.
   * @throws {BusinessRuleError} 400 sin ticket (CA4), con datos no válidos, con una caja o
   *   un empleado que no existen, fuera de plazo (RN-04), con un fresco sin defecto (CA2) o
   *   con más cantidad de la vendida; 404 si el ticket no existe (VentaNoEncontrada).
   */
  registerRefund(request = {}) {
    const {
      ticket, register, cashier, lines,
    } = request;
    if (typeof ticket !== 'string' || ticket.trim() === '') {
      throw new BusinessRuleError(400, REFUND_REASONS.NO_TICKET);
    }
    const complete = Number.isInteger(register)
      && cashier !== undefined && cashier !== null && cashier !== ''
      && hasValidLines(lines);
    if (!complete) {
      throw new BusinessRuleError(400, REFUND_REASONS.INVALID_DATA);
    }
    if (!this.registers.findById(register)) {
      throw new BusinessRuleError(400, `No existe la caja ${register}`);
    }
    if (!this.employees.findById(cashier)) {
      throw new BusinessRuleError(400, `No existe el empleado ${cashier}`);
    }

    const sale = this.sales.findSale(ticket);
    if (!sale) {
      throw new BusinessRuleError(404, `No existe el ticket ${ticket}`);
    }

    const now = this.clock.now();
    if (!Refund.isWithinPeriod(sale.dateTime, now)) {
      throw new BusinessRuleError(400, REFUND_REASONS.EXPIRED);
    }

    lines.forEach((line) => this.checkRefundLine(sale, line));

    return this.sales.saveRefund(new Refund({
      sale, lines, register, cashier, dateTime: formatLocal(now),
    }));
  }

  /** Comprueba una línea: que esté en el ticket, que se pueda devolver y la cantidad. */
  checkRefundLine(sale, line) {
    const sold = sale.lines.find((soldLine) => soldLine.product === line.product);
    if (!sold) {
      throw new BusinessRuleError(400, `El producto ${line.product} no está en el ticket ${sale.id}`);
    }

    const product = this.products.findById(line.product);
    if (product && !Refund.isReturnable(product, line.defective)) {
      throw new BusinessRuleError(400, REFUND_REASONS.FRESH_NOT_DEFECTIVE);
    }

    if (this.sales.refundedQuantity(sale.id, line.product) + line.quantity > sold.quantity) {
      throw new BusinessRuleError(400, REFUND_REASONS.TOO_MANY);
    }
  }

  // ---------------------------------------------------------------------------------
  // HU-20 · Realizar el arqueo (CU-19)
  // ---------------------------------------------------------------------------------

  /**
   * Realiza el arqueo de una caja al final del turno (SDD 2.2, realizarArqueo; CU-19).
   *
   * @param {object} request Solicitud: register (número de caja), cashier (id del empleado)
   *   y counted (euros contados).
   * @returns {CashCount} El arqueo registrado, con su descuadre y su estado.
   * @throws {BusinessRuleError} 400 si faltan datos o no son válidos, o si la caja o el
   *   empleado no existen.
   */
  performCashCount(request = {}) {
    const { register, cashier, counted } = request;
    const complete = Number.isInteger(register)
      && cashier !== undefined && cashier !== null
      && typeof counted === 'number' && Number.isFinite(counted) && counted >= 0;
    if (!complete) {
      throw new BusinessRuleError(400, 'Faltan datos del arqueo o no son válidos');
    }
    if (!this.registers.findById(register)) {
      throw new BusinessRuleError(400, `No existe la caja ${register}`);
    }
    if (!this.employees.findById(cashier)) {
      throw new BusinessRuleError(400, `No existe el empleado ${cashier}`);
    }

    const now = this.clock.now();
    const previous = this.sales.lastCashCount(register);
    const cashCount = this.sales.saveCashCount(new CashCount({
      register,
      cashier,
      dateTime: now.toISOString(),
      expected: this.sales.expectedCash(register, previous ? new Date(previous.dateTime) : null, now),
      counted,
    }));

    if (cashCount.requiresReview()) {
      this.notices.registerPendingNotice(
        MANAGER,
        `Arqueo ${cashCount.id} de la caja ${register}: descuadre de ${cashCount.discrepancy().toFixed(2)} €. `
          + 'Revisión obligatoria del encargado',
      );
    }
    return cashCount;
  }
}

module.exports = { CashRegisterService };