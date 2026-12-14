const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { CashCount } = require('../domain/CashCount');

const MANAGER = 'encargado'; // quien revisa las incidencias (RN-10, P-18)

/**
 * Casos de uso de la caja (SDD 2.2, ServicioCaja). En la HU-20 solo el arqueo (CU-19).
 * Coordina las cajas, los empleados, el repositorio de ventas y los avisos, sin decidir
 * por sí mismo: el descuadre y si es incidencia los calcula el Arqueo (CashCount).
 */
class CashRegisterService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.registers
   *   Cajas, con su número como id.
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.employees
   *   Empleados.
   * @param {import('../repositories/SalesRepository').SalesRepository} dependencies.sales
   *   Ventas, devoluciones y arqueos (RepositorioVentas).
   * @param {{registerPendingNotice: function(string, string): void}} dependencies.notices
   *   Servicio de avisos.
   * @param {{now: function(): Date}} dependencies.clock Reloj que da la fecha del arqueo.
   */
  constructor({
    registers, employees, sales, notices, clock,
  }) {
    this.registers = registers;
    this.employees = employees;
    this.sales = sales;
    this.notices = notices;
    this.clock = clock;
  }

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