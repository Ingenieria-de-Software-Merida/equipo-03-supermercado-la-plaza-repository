const { InMemoryRepository } = require('./InMemoryRepository');

/**
 * Ventas, devoluciones y arqueos en memoria (SDD 2.1, interfaz RepositorioVentas).
 * Cada colección es un InMemoryRepository.
 *
 * En la HU-19 se usa para localizar la venta por su ticket, saber cuánto se ha devuelto ya
 * de ella y guardar la devolución (guardarDevolucion).
 */
class SalesRepository {
  /**
   * @param {object} [initialData]
   * @param {Array<object>} [initialData.sales] Ventas cobradas: id (ticket), register,
   *   cashier, dateTime, loyaltyCard, lines [{ product, quantity, amount }] y
   *   payments [{ method: 'CASH' | 'CARD' | 'GIFT_CARD', amount }].
   * @param {Array<object>} [initialData.refunds] Devoluciones: ticket, register, cashier,
   *   dateTime, lines, amount, method y pointsDeducted.
   * @param {Array<object>} [initialData.cashCounts] Arqueos ya hechos.
   */
  constructor({ sales = [], refunds = [], cashCounts = [] } = {}) {
    this.sales = new InMemoryRepository(sales);
    this.refunds = new InMemoryRepository(refunds);
    this.cashCounts = new InMemoryRepository(cashCounts);
  }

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
}

module.exports = { SalesRepository };
