const { InMemoryRepository } = require('./InMemoryRepository');
const { CashCount, roundToCents } = require('../domain/CashCount');

const CASH = 'CASH';

/**
 * Ventas, devoluciones y arqueos en memoria (SDD 2.1, interfaz RepositorioVentas).
 * En la HU-20 se usa para calcular lo que debería haber en una caja y guardar el arqueo
 * (guardarArqueo). Cada colección es un InMemoryRepository.
 */
class SalesRepository {
  /**
   * @param {object} [initialData]
   * @param {Array<object>} [initialData.sales] Ventas cobradas: register, cashier, dateTime y
   *   payments [{ method: 'CASH' | 'CARD' | 'GIFT_CARD', amount }].
   * @param {Array<object>} [initialData.refunds] Devoluciones: register, cashier, dateTime,
   *   method y amount.
   * @param {Array<object>} [initialData.cashCounts] Arqueos ya hechos. Se convierten en CashCount.
   */
  constructor({ sales = [], refunds = [], cashCounts = [] } = {}) {
    this.sales = new InMemoryRepository(sales);
    this.refunds = new InMemoryRepository(refunds);
    this.cashCounts = new InMemoryRepository(
      cashCounts.map((data) => (data instanceof CashCount ? data : new CashCount(data))),
    );
  }

  /**
   * @param {number} register Número de la caja.
   * @returns {CashCount|null} El último arqueo de la caja, o null si no tiene ninguno.
   */
  lastCashCount(register) {
    const counts = this.cashCounts.findAll((count) => count.register === register);
    if (counts.length === 0) {
      return null;
    }
    return counts.reduce((last, count) => (new Date(count.dateTime) > new Date(last.dateTime) ? count : last));
  }

  /**
   * Lo que debería haber en efectivo en la caja (CU-19, paso 2): lo cobrado en efectivo
   * menos lo devuelto en efectivo entre dos instantes. El turno empieza en el último
   * arqueo de la caja.
   *
   * @param {number} register Número de la caja.
   * @param {Date|null} since Inicio del turno (excluido), o null si la caja no tiene arqueos.
   * @param {Date} until Fin del turno (incluido).
   * @returns {number} Importe esperado en euros, redondeado a céntimos.
   */
  expectedCash(register, since, until) {
    const inShift = (item) => item.register === register
      && (since === null || new Date(item.dateTime) > since)
      && new Date(item.dateTime) <= until;

    const collected = this.sales.findAll(inShift)
      .flatMap((sale) => sale.payments ?? [])
      .filter((payment) => payment.method === CASH)
      .reduce((total, payment) => total + payment.amount, 0);
    const refunded = this.refunds.findAll(inShift)
      .filter((refund) => refund.method === CASH)
      .reduce((total, refund) => total + refund.amount, 0);

    return roundToCents(collected - refunded);
  }

  /**
   * Guarda un arqueo (SDD 2.1, guardarArqueo). Los arqueos no se modifican después (SDD 3.2).
   *
   * @param {CashCount} cashCount Arqueo nuevo, sin id.
   * @returns {CashCount} El arqueo guardado, con su id.
   */
  saveCashCount(cashCount) {
    return this.cashCounts.save(cashCount);
  }
}

module.exports = { SalesRepository };