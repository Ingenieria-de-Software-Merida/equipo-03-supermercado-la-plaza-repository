const { Interval } = require('./Interval');

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Convierte '2026-12-20' en la medianoche local de ese día.
 *
 * @param {string} text Fecha con el formato AAAA-MM-DD.
 * @returns {Date|null} La fecha, o null si el texto no es una fecha que exista.
 */
function parseDay(text) {
  const match = typeof text === 'string' ? DATE_PATTERN.exec(text) : null;
  if (!match) {
    return null;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  const exists = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return exists ? date : null;
}

/**
 * Oferta (SDD 2.2, clase Oferta). Conoce su producto, su tipo y su periodo de vigencia, que
 * va desde el primer minuto del día de inicio hasta el último del día de fin, ambos
 * incluidos. El periodo es un Intervalo [inicio, fin), así que termina a las 00:00 del día
 * siguiente al de fin.
 */
class Offer {
  /**
   * @param {object} data
   * @param {number} [data.id] Identificador; lo pone el repositorio al guardarla.
   * @param {string} data.product Producto (id).
   * @param {string} data.type 'PERCENTAGE', '2X1', '3X2' o 'VOLUME'.
   * @param {number} [data.percentage] Porcentaje, en las ofertas PERCENTAGE.
   * @param {Array<object>} [data.tiers] Escalones, en las ofertas VOLUME.
   * @param {string} data.start Primer día, AAAA-MM-DD.
   * @param {string} data.end Último día, AAAA-MM-DD.
   * @param {Array<number>} [data.replaces] Ofertas a las que sustituyó al guardarse (P-11).
   */
  constructor({
    id, product, type, percentage, tiers, start, end, replaces,
  }) {
    if (id !== undefined) this.id = id;
    this.product = product;
    this.type = type;
    if (percentage !== undefined) this.percentage = percentage;
    if (tiers !== undefined) this.tiers = tiers;
    this.start = start;
    this.end = end;
    if (replaces !== undefined) this.replaces = replaces;
  }

  /** @returns {Interval} El periodo de vigencia, [inicio, día siguiente al fin). */
  period() {
    const first = parseDay(this.start);
    const last = parseDay(this.end);
    const dayAfterLast = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    return new Interval(first, dayAfterLast);
  }

  /**
   * @param {Date} date Instante.
   * @returns {boolean} true si la oferta está vigente en ese instante.
   */
  isActiveOn(date) {
    const period = this.period();
    return period.start <= date && date < period.end;
  }

  /**
   * RN-01 y RF-08: dos ofertas no se pueden acumular sobre el mismo producto.
   *
   * @param {Offer} other Otra oferta.
   * @returns {boolean} true si son del mismo producto y comparten algún día.
   */
  overlaps(other) {
    return this.product === other.product && this.period().overlaps(other.period());
  }
}

module.exports = { Offer, parseDay };
