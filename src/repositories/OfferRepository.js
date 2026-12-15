const { InMemoryRepository } = require('./InMemoryRepository');
const { Offer } = require('../domain/Offer');

/**
 * Ofertas en memoria: la parte de ofertas de RepositorioInventario (SDD 2.1 y 3.2). Al
 * guardar una oferta comprueba que no se solape con otra del mismo producto.
 */
class OfferRepository {
  /**
   * @param {Array<object>} [initialOffers] Ofertas con las que arranca. Se convierten en Offer.
   */
  constructor(initialOffers = []) {
    this.offers = new InMemoryRepository(
      initialOffers.map((data) => (data instanceof Offer ? data : new Offer(data))),
    );
  }

  /**
   * @param {Offer} offer Oferta nueva.
   * @returns {Array<Offer>} Las ofertas guardadas que se solapan con ella.
   */
  findOverlapping(offer) {
    return this.offers.findAll((saved) => saved.overlaps(offer));
  }

  /**
   * Guarda una oferta (SDD 2.1, guardarOferta). P-11, acordado con el cliente: si se solapa
   * en fechas con otras del mismo producto, la nueva se guarda y sustituye a las anteriores.
   *
   * @param {Offer} offer Oferta nueva, sin id.
   * @returns {Offer} La oferta guardada, con su id y los ids de las que sustituye.
   */
  saveReplacing(offer) {
    const replaced = this.findOverlapping(offer);
    replaced.forEach((saved) => this.offers.delete(saved.id));
    offer.replaces = replaced.map((saved) => saved.id);
    return this.offers.save(offer);
  }

  /**
   * @param {function(Offer): boolean} [condition] Filtro; sin él, devuelve todas.
   * @returns {Array<Offer>} Las ofertas guardadas que cumplen la condición.
   */
  findAll(condition) {
    return this.offers.findAll(condition);
  }
}

module.exports = { OfferRepository };
