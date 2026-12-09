const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { OfferService } = require('../../src/services/OfferService');
const { fixedClock } = require('../../src/clock');

const TODAY = '2026-12-09T10:00:00';

function setUp({ initialProducts = [], initialOffers = [], now = TODAY } = {}) {
  const products = new InMemoryRepository(
    initialProducts.length > 0
      ? initialProducts
      : [
          { id: 1, name: 'Leche entera 1L', saleType: 'unit', active: true },
          { id: 2, name: 'Queso curado al peso', saleType: 'weight', active: true },
        ]
  );
  const offers = new InMemoryRepository(initialOffers);
  const service = new OfferService({
    products,
    offers,
    clock: fixedClock(now),
  });

  return { service, products, offers };
}

function offerRequest(changes = {}) {
  return {
    productId: 1,
    type: 'percentage',
    discount: 20,
    startDate: '2026-12-10',
    endDate: '2026-12-20',
    ...changes,
  };
}

describe('HU-11 · Definir oferta (servicio)', () => {
  test('HU-11 CA1 · crea una oferta válida por porcentaje con fechas válidas', () => {
    const { service, offers } = setUp();

    const offer = service.defineOffer(offerRequest());

    expect(offer).toMatchObject({
      id: 1,
      productId: 1,
      type: 'percentage',
      discount: 20,
      startDate: '2026-12-10',
      endDate: '2026-12-20',
    });
    expect(offers.findAll()).toHaveLength(1);
  });

  test('HU-11 CA1 · crea una oferta válida por volumen con tramos válidos', () => {
    const { service } = setUp();

    const offer = service.defineOffer(
      offerRequest({
        type: 'volume',
        discount: undefined,
        tiers: [{ minQuantity: 3, discount: 10 }],
      })
    );

    expect(offer).toMatchObject({
      productId: 1,
      type: 'volume',
      tiers: [{ minQuantity: 3, discount: 10 }],
    });
  });

  test('HU-11 CA2 · sustituye la oferta anterior cuando solapa en fechas en el mismo producto', () => {
    const { service, offers } = setUp({
      initialOffers: [
        {
          id: 10,
          productId: 1,
          type: 'percentage',
          discount: 10,
          startDate: '2026-12-10',
          endDate: '2026-12-20',
        },
      ],
    });

    const replacement = service.defineOffer(
      offerRequest({
        type: '3x2',
        discount: undefined,
        startDate: '2026-12-15',
        endDate: '2026-12-25',
      })
    );

    const productOffers = offers.findAll((item) => item.productId === 1);
    expect(productOffers).toHaveLength(1);
    expect(productOffers[0].id).toBe(replacement.id);
    expect(productOffers[0].type).toBe('3x2');
  });

  test('HU-11 CA2 · conserva ofertas de otro producto aunque coincidan las fechas', () => {
    const { service, offers } = setUp({
      initialProducts: [
        { id: 1, name: 'Leche entera 1L', saleType: 'unit', active: true },
        { id: 2, name: 'Yogur natural', saleType: 'unit', active: true },
      ],
      initialOffers: [
        {
          id: 10,
          productId: 2,
          type: 'percentage',
          discount: 15,
          startDate: '2026-12-10',
          endDate: '2026-12-20',
        },
      ],
    });

    service.defineOffer(offerRequest({ productId: 1 }));

    expect(offers.findAll()).toHaveLength(2);
  });

  test('HU-11 CA3 · rechaza una oferta 2x1 si el producto se vende por peso', () => {
    const { service, offers } = setUp();

    expect(() =>
      service.defineOffer(
        offerRequest({
          productId: 2,
          type: '2x1',
          discount: undefined,
        })
      )
    ).toThrow('No se puede aplicar una oferta 2x1 a un producto vendido por peso');
    expect(offers.findAll()).toHaveLength(0);
  });

  test('HU-11 CA4 · rechaza si la fecha de fin es anterior a la fecha de inicio', () => {
    const { service, offers } = setUp();

    expect(() =>
      service.defineOffer(
        offerRequest({
          startDate: '2026-12-20',
          endDate: '2026-12-10',
        })
      )
    ).toThrow('La fecha de fin no puede ser anterior a la fecha de inicio');
    expect(offers.findAll()).toHaveLength(0);
  });

  test.each([
    ['sin porcentaje en oferta percentage', { type: 'percentage', discount: undefined }],
    ['porcentaje fuera de rango (0)', { type: 'percentage', discount: 0 }],
    ['porcentaje fuera de rango (100)', { type: 'percentage', discount: 100 }],
    ['sin tramos en oferta volume', { type: 'volume', discount: undefined, tiers: [] }],
    ['tipo de oferta no permitido', { type: 'cupon', discount: 10 }],
  ])('HU-11 CA1 · rechaza %s', (_case, changes) => {
    const { service, offers } = setUp();

    expect(() => service.defineOffer(offerRequest(changes))).toThrow();
    expect(offers.findAll()).toHaveLength(0);
  });

  test.each([
    ['producto inexistente', { productId: 999 }],
    ['fecha de inicio inválida', { startDate: 'no-es-fecha' }],
    ['fecha de fin inválida', { endDate: 'no-es-fecha' }],
  ])('HU-11 · rechaza entrada inválida (%s)', (_case, changes) => {
    const { service, offers } = setUp();

    expect(() => service.defineOffer(offerRequest(changes))).toThrow();
    expect(offers.findAll()).toHaveLength(0);
  });
});