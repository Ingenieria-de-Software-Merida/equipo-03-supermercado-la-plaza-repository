const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { Refund, REFUND_PERIOD_DAYS } = require('../domain/Refund');

/** Texto de cada rechazo; los de CA2 y CA4 son los de los criterios de la HU-19. */
const REASONS = {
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
 * Casos de uso de la caja (SDD 2.2, ServicioCaja). En la HU-19, registrar una devolución
 * (CU-18). Localiza la venta por el ticket, comprueba el plazo y deja constancia de quién
 * y cuándo, sin guardar datos por sí mismo.
 */
class CashRegisterService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.products
   *   Productos, con su id y si son frescos.
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.sales
   *   Ventas cobradas, por número de ticket (RepositorioVentas).
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.refunds
   *   Devoluciones registradas (RepositorioVentas.guardarDevolucion).
   * @param {{now: function(): Date}} dependencies.clock Reloj del sistema.
   */
  constructor({
    products, sales, refunds, clock,
  }) {
    this.products = products;
    this.sales = sales;
    this.refunds = refunds;
    this.clock = clock;
  }

  /**
   * Registra una devolución (SDD 2.4, ServicioCaja.registrarDevolucion; CU-18).
   *
   * @param {object} request Solicitud: ticket, cashier y lines (product, quantity, defective).
   * @returns {Refund} La devolución registrada, con su id, el importe y el medio de reembolso.
   * @throws {BusinessRuleError} 400 sin ticket (CA4), con datos no válidos, fuera de plazo
   *   (RN-04), con un fresco sin defecto (CA2) o con más cantidad de la vendida; 404 si el
   *   ticket no existe (VentaNoEncontrada).
   */
  registerRefund(request = {}) {
    const { ticket, cashier, lines } = request;
    if (typeof ticket !== 'string' || ticket.trim() === '') {
      throw new BusinessRuleError(400, REASONS.NO_TICKET);
    }
    if (typeof cashier !== 'string' || cashier.trim() === '' || !hasValidLines(lines)) {
      throw new BusinessRuleError(400, REASONS.INVALID_DATA);
    }

    const sale = this.sales.findById(ticket);
    if (!sale) {
      throw new BusinessRuleError(404, `No existe el ticket ${ticket}`);
    }

    const now = this.clock.now();
    if (!Refund.isWithinPeriod(sale.date, now)) {
      throw new BusinessRuleError(400, REASONS.EXPIRED);
    }

    lines.forEach((line) => this.checkLine(sale, line));

    const refund = new Refund({
      sale, lines, cashier, date: formatLocal(now),
    });
    return this.refunds.save(refund);
  }

  /** Comprueba una línea: que esté en el ticket, que se pueda devolver y la cantidad. */
  checkLine(sale, line) {
    const sold = sale.lines.find((soldLine) => soldLine.product === line.product);
    if (!sold) {
      throw new BusinessRuleError(400, `El producto ${line.product} no está en el ticket ${sale.id}`);
    }

    const product = this.products.findById(line.product);
    if (product && !Refund.isReturnable(product, line.defective)) {
      throw new BusinessRuleError(400, REASONS.FRESH_NOT_DEFECTIVE);
    }

    const alreadyReturned = this.refunds
      .findAll((refund) => refund.ticket === sale.id)
      .flatMap((refund) => refund.lines)
      .filter((returned) => returned.product === line.product)
      .reduce((sum, returned) => sum + returned.quantity, 0);
    if (alreadyReturned + line.quantity > sold.quantity) {
      throw new BusinessRuleError(400, REASONS.TOO_MANY);
    }
  }
}

module.exports = { CashRegisterService };
