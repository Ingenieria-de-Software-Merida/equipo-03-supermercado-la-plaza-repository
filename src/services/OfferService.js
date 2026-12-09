const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { systemClock } = require('../clock');

const ALLOWED_TYPES = new Set(['percentage', '2x1', '3x2', 'volume']);

function parseDate(value) {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function datesOverlap(startA, endA, startB, endB) {
  return startA <= endB && startB <= endA;
}

class OfferService {
  constructor({ products, offers, clock = systemClock } = {}) {
    this.products = products;
    this.offers = offers;
    this.clock = clock;
  }

  defineOffer(data = {}) {
    const { productId, type, discount, tiers, startDate, endDate } = data;

    const product = this.products ? this.products.findById(productId) : null;
    if (!product) {
      throw new BusinessRuleError(400, 'No existe el producto indicado');
    }

    if (!ALLOWED_TYPES.has(type)) {
      throw new BusinessRuleError(400, 'Tipo de oferta no permitido');
    }

    const start = parseDate(startDate);
    const end = parseDate(endDate);
    if (!start || !end) {
      throw new BusinessRuleError(400, 'Las fechas de inicio y fin deben ser válidas');
    }

    if (end < start) {
      throw new BusinessRuleError(400, 'La fecha de fin no puede ser anterior a la fecha de inicio');
    }

    if (type === '2x1' && product.saleType === 'weight') {
      throw new BusinessRuleError(400, 'No se puede aplicar una oferta 2x1 a un producto vendido por peso');
    }

    if (type === 'percentage') {
      if (typeof discount !== 'number' || Number.isNaN(discount) || discount <= 0 || discount >= 100) {
        throw new BusinessRuleError(400, 'El porcentaje de descuento debe estar entre 1 y 99');
      }
    }

    if (type === 'volume') {
      if (!Array.isArray(tiers) || tiers.length === 0) {
        throw new BusinessRuleError(400, 'Una oferta por volumen requiere al menos un tramo válido');
      }
      const validTiers = tiers.every(
        (tier) =>
          tier &&
          typeof tier.minQuantity === 'number' &&
          tier.minQuantity > 0 &&
          typeof tier.discount === 'number' &&
          tier.discount > 0 &&
          tier.discount < 100
      );
      if (!validTiers) {
        throw new BusinessRuleError(400, 'Los tramos de la oferta por volumen no son válidos');
      }
    }

    // Acuerdo P-11: si solapa en fechas con otra oferta del mismo producto, se sustituye.
    const existingOffers = this.offers.findAll((item) => item.productId === productId);
    for (const existing of existingOffers) {
      const existingStart = parseDate(existing.startDate);
      const existingEnd = parseDate(existing.endDate);
      if (existingStart && existingEnd && datesOverlap(start, end, existingStart, existingEnd)) {
        this.offers.delete(existing.id);
      }
    }

    const offerToSave = {
      productId,
      type,
      startDate,
      endDate,
      createdAt: this.clock.now().toISOString(),
    };

    if (type === 'percentage') {
      offerToSave.discount = discount;
    }
    if (type === 'volume') {
      offerToSave.tiers = tiers;
    }

    return this.offers.save(offerToSave);
  }
}

module.exports = { OfferService };