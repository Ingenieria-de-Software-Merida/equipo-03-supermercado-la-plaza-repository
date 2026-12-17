/**
 * Tipos de oferta (SDD 2.2, interfaz TipoOferta, patrón Strategy). RN-05: solo se permiten
 * descuentos en porcentaje, 2x1, 3x2 y precios especiales por volumen.
 *
 * Cada tipo sabe qué parámetros necesita: problem(product) devuelve el texto del rechazo
 * si falta algo o no es válido, o null si la oferta se puede guardar.
 */

const SoldBy = Object.freeze({ UNIT: 'UNIT', WEIGHT: 'WEIGHT' });

/** OfertaPorcentaje: aplica un porcentaje de descuento sobre el precio. */
class PercentageOffer {
  /** @param {{percentage: number}} params Porcentaje de descuento, de 1 a 99. */
  constructor({ percentage } = {}) {
    this.percentage = percentage;
  }

  problem() {
    const valid = Number.isInteger(this.percentage) && this.percentage >= 1 && this.percentage <= 99;
    return valid ? null : 'El porcentaje de descuento tiene que estar entre 1 y 99';
  }

  params() {
    return { percentage: this.percentage };
  }
}

/** OfertaLlevaPaga: 2x1 y 3x2, el cliente lleva n unidades y paga m. */
class TakePayOffer {
  /** @param {'2X1'|'3X2'} type Tipo de oferta. */
  constructor(type) {
    this.type = type;
  }

  /** HU-11 CA3: solo se admite en productos que se venden por unidad. */
  problem(product) {
    if (product.soldBy !== SoldBy.UNIT) {
      return `El ${this.type.toLowerCase()} solo se admite en productos por unidad`;
    }
    return null;
  }

  params() {
    return {};
  }
}

/** OfertaPorVolumen: un precio especial a partir de una cantidad, por escalones. */
class VolumeOffer {
  /**
   * @param {{tiers: Array<{minQuantity: number, unitPrice: number}>}} params Escalones:
   *   a partir de minQuantity unidades, cada una cuesta unitPrice euros.
   */
  constructor({ tiers } = {}) {
    this.tiers = tiers;
  }

  /** HU-11 CA1: exige sus escalones, cada uno con una cantidad mínima (2 o más) y un precio. */
  problem() {
    const valid = Array.isArray(this.tiers) && this.tiers.length > 0
      && this.tiers.every((tier, index) => tier
        && Number.isInteger(tier.minQuantity) && tier.minQuantity >= 2
        && typeof tier.unitPrice === 'number' && tier.unitPrice > 0
        && (index === 0 || tier.minQuantity > this.tiers[index - 1].minQuantity));
    return valid ? null : 'Una oferta por volumen exige sus escalones con la cantidad mínima y el precio';
  }

  params() {
    return { tiers: this.tiers };
  }
}

/**
 * Crea el tipo de oferta de una petición.
 *
 * @param {object} request Petición con type y sus parámetros.
 * @returns {PercentageOffer|TakePayOffer|VolumeOffer|null} El tipo, o null si no está permitido.
 */
function offerTypeFor(request) {
  switch (request.type) {
    case 'PERCENTAGE': return new PercentageOffer(request);
    case '2X1':
    case '3X2': return new TakePayOffer(request.type);
    case 'VOLUME': return new VolumeOffer(request);
    default: return null;
  }
}

module.exports = {
  PercentageOffer, TakePayOffer, VolumeOffer, offerTypeFor, SoldBy,
};
