const { InMemoryRepository } = require('./InMemoryRepository');
const { CashCount, roundToCents } = require('../domain/CashCount');

const CASH = 'CASH';

/**
 * Ventas, devoluciones y arqueos en memoria (SDD 2.1, interfaz RepositorioVentas).
 * Cada colección es un InMemoryRepository.
 *
 * En la HU-19 se usa para localizar la venta por su ticket, saber cuánto se ha devuelto ya
 * de ella y guardar la devolución (guardarDevolucion).
 * En la HU-20 se usa para calcular lo que debería haber en una caja y guardar el arqueo
 * (guardarArqueo).
 */
class SalesRepository {
  /**
   * @param {object} [initialData]
   * @param {Array<object>} [initialData.sales] Ventas cobradas: id (ticket), register,
   *   cashier, dateTime, loyaltyCard, lines [{ product, quantity, amount }] y
   *   payments [{ method: 'CASH' | 'CARD' | 'GIFT_CARD', amount }].
   * @param {Array<object>} [initialData.refunds] Devoluciones: ticket, register, cashier,
   *   dateTime, lines, amount, method y pointsDeducted.
   * @param {Array<object>} [initialData.cashCounts] Arqueos ya hechos. Se convierten en CashCount.
   */
  constructor({ sales = [], refunds = [], cashCounts = [] } = {}) {
    this.sales = new InMemoryRepository(sales);
    this.refunds = new InMemoryRepository(refunds);
    this.cashCounts = new InMemoryRepository(
      cashCounts.map((data) => (data instanceof CashCount ? data : new CashCount(data))),
    );
  }

  // ---------------------------------------------------------------------------------
  // HU-19 · Registrar devolución (CU-18)
  // ---------------------------------------------------------------------------------

  /**
   * @param {string} ticket Número de ticket.
   * @returns {object|null} La venta, o null si no existe ese ticket.
   */
  findSale(ticket) {
    return this.sales.findById(ticket);
  }

  /**
   * @param {string} ticket Número de ticket de la venta.
   * @param {string} product Producto.
   * @returns {number} Unidades de ese producto ya devueltas de esa venta.
   */
  refundedQuantity(ticket, product) {
    return this.refunds
      .findAll((refund) => refund.ticket === ticket)
      .flatMap((refund) => refund.lines ?? [])
      .filter((line) => line.product === product)
      .reduce((total, line) => total + line.quantity, 0);
  }

  /**
   * Guarda una devolución (SDD 2.1, guardarDevolucion).
   *
   * @param {object} refund Devolución nueva, sin id.
   * @returns {object} La devolución guardada, con su id.
   */
  saveRefund(refund) {
    return this.refunds.save(refund);
  }

  // ---------------------------------------------------------------------------------
  // HU-20 · Realizar el arqueo (CU-19)
  // ---------------------------------------------------------------------------------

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
   * arqueo de la caja. Usa las mismas ventas y devoluciones que la HU-18 y la HU-19.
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