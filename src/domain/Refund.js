/** RN-04: las devoluciones se aceptan durante los quince días posteriores a la compra. */
const REFUND_PERIOD_DAYS = 15;

/** Destino del producto devuelto (P-17): vuelve al stock o, si tiene defecto, pasa a merma. */
const RefundDestination = Object.freeze({
  STOCK: 'STOCK',
  WASTE: 'WASTE',
});

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Pasa euros a céntimos enteros, para calcular importes sin errores de redondeo. */
function toCents(euros) {
  return Math.round(euros * 100);
}

/** Día del calendario de una fecha, sin la hora, para contar días completos. */
function calendarDay(date) {
  const value = new Date(date);
  return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
}

/**
 * Devolución (SDD 2.2, clase Devolucion). Conoce la venta original, las líneas devueltas,
 * la caja, la fecha, el empleado que la registra y el importe. Comprueba el plazo y calcula
 * el importe a devolver según lo pagado (RF-18, RN-04, P-17).
 */
class Refund {
  /**
   * @param {string|Date} saleDateTime Fecha de la compra.
   * @param {string|Date} today Fecha de hoy.
   * @returns {number} Días completos de calendario desde la compra.
   */
  static daysSincePurchase(saleDateTime, today) {
    return Math.round((calendarDay(today) - calendarDay(saleDateTime)) / MS_PER_DAY);
  }

  /**
   * @returns {boolean} true si no han pasado más de 15 días desde la compra (RN-04).
   */
  static isWithinPeriod(saleDateTime, today) {
    return Refund.daysSincePurchase(saleDateTime, today) <= REFUND_PERIOD_DAYS;
  }

  /**
   * @param {{fresh: boolean}} product Producto devuelto.
   * @param {boolean} [defective] Si el cliente lo devuelve con defecto o dañado.
   * @returns {boolean} false para un fresco sin defecto (P-17); true en otro caso.
   */
  static isReturnable(product, defective) {
    return !product.fresh || defective === true;
  }

  /**
   * @param {object} data
   * @param {object} data.sale Venta original: id (ticket), lines (product, quantity,
   *   amount), payments (method, amount) y loyaltyCard.
   * @param {Array<{product: string, quantity: number, defective?: boolean}>} data.lines
   *   Líneas que se devuelven.
   * @param {number} data.register Caja en la que se registra.
   * @param {number|string} data.cashier Empleado que la registra.
   * @param {string} data.dateTime Fecha y hora de la devolución.
   */
  constructor({
    sale, lines, register, cashier, dateTime,
  }) {
    this.ticket = sale.id;
    this.register = register;
    this.cashier = cashier;
    this.dateTime = dateTime;
    this.lines = lines.map((line) => {
      const sold = sale.lines.find((soldLine) => soldLine.product === line.product);
      const cents = Math.round((toCents(sold.amount) * line.quantity) / sold.quantity);
      return {
        product: line.product,
        quantity: line.quantity,
        amount: cents / 100,
        destination: line.defective === true ? RefundDestination.WASTE : RefundDestination.STOCK,
      };
    });
    const totalCents = this.lines.reduce((sum, line) => sum + toCents(line.amount), 0);
    this.amount = totalCents / 100;
    // P-17: se reembolsa con el mismo medio de pago de la venta.
    this.method = sale.payments[0].method;
    // P-17 y RF-09: se quitan los puntos ganados, uno por euro devuelto.
    this.pointsDeducted = sale.loyaltyCard ? Math.floor(totalCents / 100) : 0;
  }
}

module.exports = {
  Refund, RefundDestination, REFUND_PERIOD_DAYS, toCents,
};
