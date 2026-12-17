const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { Offer, parseDay } = require('../domain/Offer');
const { offerTypeFor } = require('../domain/offerTypes');

/** Texto de cada rechazo de la HU-11 que no depende del tipo de oferta. */
const OFFER_REASONS = {
  INVALID_DATA: 'Faltan datos de la oferta o no son válidos',
  TYPE_NOT_ALLOWED: 'Tipo de oferta no permitido: solo porcentaje, 2x1, 3x2 o volumen',
  END_BEFORE_START: 'La fecha de fin no puede ser anterior a la de inicio',
};

/**
 * Casos de uso del inventario (SDD 2.2, ServicioInventario). En la HU-11, definir una oferta
 * temporal (CU-11). Coordina el producto, el tipo de oferta y el repositorio, sin decidir
 * por sí mismo: cada tipo de oferta valida sus parámetros y la Oferta sabe si se solapa.
 */
class InventoryService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.products
   *   Productos, con su id y si se venden por unidad o por peso (soldBy).
   * @param {import('../repositories/OfferRepository').OfferRepository} dependencies.offers
   *   Ofertas (RepositorioInventario).
   */
  constructor({ products, offers }) {
    this.products = products;
    this.offers = offers;
  }

  /**
   * Define una oferta temporal (SDD 2.4, ServicioInventario.guardarOferta; CU-11).
   *
   * @param {object} request Solicitud: product, type ('PERCENTAGE', '2X1', '3X2' o
   *   'VOLUME'), percentage o tiers según el tipo, start y end (AAAA-MM-DD).
   * @returns {Offer} La oferta guardada, con su id y las ofertas a las que sustituye (P-11).
   * @throws {BusinessRuleError} 400 si faltan datos, el tipo no está permitido (RN-05), el
   *   fin es anterior al inicio (CU-11, 3a), faltan los escalones (CA1), el porcentaje no es
   *   válido o es un 2x1 o 3x2 en un producto por peso (CA3); 404 si el producto no existe.
   */
  saveOffer(request = {}) {
    const { product: productId, start, end } = request;
    const startDay = parseDay(start);
    const endDay = parseDay(end);
    if (typeof productId !== 'string' || productId === '' || !startDay || !endDay) {
      throw new BusinessRuleError(400, OFFER_REASONS.INVALID_DATA);
    }

    const offerType = offerTypeFor(request);
    if (!offerType) {
      throw new BusinessRuleError(400, OFFER_REASONS.TYPE_NOT_ALLOWED);
    }

    const product = this.products.findById(productId);
    if (!product) {
      throw new BusinessRuleError(404, `No existe el producto ${productId}`);
    }

    if (endDay < startDay) {
      throw new BusinessRuleError(400, OFFER_REASONS.END_BEFORE_START);
    }

    const problem = offerType.problem(product);
    if (problem) {
      throw new BusinessRuleError(400, problem);
    }

    return this.offers.saveReplacing(new Offer({
      product: productId, type: request.type, ...offerType.params(), start, end,
    }));
  }
}

module.exports = { InventoryService };
