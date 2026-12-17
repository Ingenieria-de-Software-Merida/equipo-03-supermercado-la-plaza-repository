const { InventoryService } = require('../../src/services/InventoryService');
const { Offer } = require('../../src/domain/Offer');
const { PercentageOffer, TakePayOffer, VolumeOffer } = require('../../src/domain/offerTypes');
const { OfferRepository } = require('../../src/repositories/OfferRepository');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');

// Pruebas unitarias de la HU-11 · Definir oferta temporal (CU-11).
// Llaman directamente al servicio, al repositorio y a las clases del dominio, cada una con
// sus propios datos. Los rechazos comprueban el texto exacto del criterio.

// Un producto que se vende por unidad y otro que se vende por peso.
const products = [
  { id: 'P-DET', name: 'Detergente 3 L', soldBy: 'UNIT' },
  { id: 'P-TOM', name: 'Tomate pera', soldBy: 'WEIGHT' },
];

// Prepara el servicio con sus propios repositorios para cada prueba.
function setUp(initialOffers = []) {
  const offers = new OfferRepository(initialOffers);
  const service = new InventoryService({
    products: new InMemoryRepository(products),
    offers,
  });
  return { service, offers };
}

// La petición de una oferta del 20 % en el detergente, del 20 al 31 de diciembre.
function offerRequest(overrides = {}) {
  return {
    product: 'P-DET', type: 'PERCENTAGE', percentage: 20, start: '2026-12-20', end: '2026-12-31', ...overrides,
  };
}

describe('HU-11 · Offer (dominio)', () => {
  test('HU-11 RN-05 · está vigente el primer y el último día de su periodo', () => {
    const offer = new Offer(offerRequest());

    expect(offer.isActiveOn(new Date(2026, 11, 20, 0, 0))).toBe(true);
    expect(offer.isActiveOn(new Date(2026, 11, 31, 23, 59))).toBe(true);
  });

  test('HU-11 RN-05 · no está vigente el día después de su fin', () => {
    const offer = new Offer(offerRequest());

    expect(offer.isActiveOn(new Date(2027, 0, 1, 0, 0))).toBe(false);
  });

  test('HU-11 CA2 · dos ofertas del mismo producto que comparten un día se solapan', () => {
    const current = new Offer(offerRequest());
    const next = new Offer(offerRequest({ start: '2026-12-31', end: '2027-01-10' }));

    expect(current.overlaps(next)).toBe(true);
  });

  test('HU-11 CA2 · una oferta que empieza el día después de que acabe otra no se solapa', () => {
    const current = new Offer(offerRequest());
    const next = new Offer(offerRequest({ start: '2027-01-01', end: '2027-01-10' }));

    expect(current.overlaps(next)).toBe(false);
  });

  test('HU-11 CA2 · ofertas de productos distintos nunca se solapan', () => {
    const current = new Offer(offerRequest());
    const other = new Offer(offerRequest({ product: 'P-TOM' }));

    expect(current.overlaps(other)).toBe(false);
  });
});

// Tipos de oferta (Strategy, SDD 2.2): cada uno dice qué le falta, o null si es válido.
describe('HU-11 · Tipos de oferta (particiones y límites)', () => {
  test.each([1, 50, 99])('HU-11 RN-05 · un porcentaje de %i es válido', (percentage) => {
    expect(new PercentageOffer({ percentage }).problem(products[0])).toBeNull();
  });

  test.each([0, 100, -5, 12.5, undefined])('HU-11 RN-05 · un porcentaje de %s no es válido', (percentage) => {
    expect(new PercentageOffer({ percentage }).problem(products[0]))
      .toBe('El porcentaje de descuento tiene que estar entre 1 y 99');
  });

  test('HU-11 CA3 · un 2x1 en un producto por unidad es válido', () => {
    expect(new TakePayOffer('2X1').problem(products[0])).toBeNull();
  });

  test('HU-11 CA3 · un 2x1 en un producto por peso no es válido', () => {
    expect(new TakePayOffer('2X1').problem(products[1]))
      .toBe('El 2x1 solo se admite en productos por unidad');
  });

  test('HU-11 CA3 · un 3x2 en un producto por peso tampoco es válido', () => {
    expect(new TakePayOffer('3X2').problem(products[1]))
      .toBe('El 3x2 solo se admite en productos por unidad');
  });

  test('HU-11 CA1 · unos escalones con cantidad mínima y precio son válidos', () => {
    const tiers = [{ minQuantity: 3, unitPrice: 4 }, { minQuantity: 6, unitPrice: 3.5 }];

    expect(new VolumeOffer({ tiers }).problem(products[0])).toBeNull();
  });

  test.each([
    ['sin escalones', undefined],
    ['con la lista vacía', []],
    ['sin precio', [{ minQuantity: 3 }]],
    ['con una cantidad mínima de 1', [{ minQuantity: 1, unitPrice: 4 }]],
    ['con un precio de 0', [{ minQuantity: 3, unitPrice: 0 }]],
    ['con las cantidades desordenadas', [{ minQuantity: 6, unitPrice: 3.5 }, { minQuantity: 3, unitPrice: 4 }]],
  ])('HU-11 CA1 · una oferta por volumen %s no es válida', (description, tiers) => {
    expect(new VolumeOffer({ tiers }).problem(products[0]))
      .toBe('Una oferta por volumen exige sus escalones con la cantidad mínima y el precio');
  });
});

describe('HU-11 · OfferRepository', () => {
  test('HU-11 CA2 · al guardar, quita las ofertas que se solapan y anota a cuáles sustituye', () => {
    const offers = new OfferRepository([offerRequest({ id: 7 })]);

    const saved = offers.saveReplacing(new Offer(offerRequest({ start: '2026-12-25', end: '2027-01-05' })));

    expect(saved.replaces).toEqual([7]);
    expect(offers.findAll().map((offer) => offer.id)).toEqual([saved.id]);
  });
});

describe('HU-11 · InventoryService.saveOffer', () => {
  // Un criterio, una prueba.
  test('HU-11 CA1 · guarda una oferta por volumen con sus escalones', () => {
    const { service } = setUp();
    const tiers = [{ minQuantity: 3, unitPrice: 4 }];

    const offer = service.saveOffer(offerRequest({ type: 'VOLUME', percentage: undefined, tiers }));

    expect(offer).toMatchObject({
      id: 1, product: 'P-DET', type: 'VOLUME', tiers, start: '2026-12-20', end: '2026-12-31', replaces: [],
    });
  });

  test('HU-11 CA1 · rechaza una oferta por volumen sin escalones', () => {
    const { service } = setUp();

    expect(() => service.saveOffer(offerRequest({ type: 'VOLUME', percentage: undefined })))
      .toThrow('Una oferta por volumen exige sus escalones con la cantidad mínima y el precio');
  });

  test('HU-11 CA2 · la nueva oferta que coincide en fechas sustituye a la anterior (P-11)', () => {
    const { service, offers } = setUp([offerRequest({ id: 1 })]);

    const offer = service.saveOffer(offerRequest({ percentage: 30, start: '2026-12-28', end: '2027-01-06' }));

    expect(offer.replaces).toEqual([1]);
    expect(offers.findAll()).toHaveLength(1);
    expect(offers.findAll()[0].percentage).toBe(30);
  });

  test('HU-11 CA2 · una oferta de otro producto en las mismas fechas no sustituye a nada', () => {
    const { service, offers } = setUp([offerRequest({ id: 1 })]);

    const offer = service.saveOffer(offerRequest({ product: 'P-TOM' }));

    expect(offer.replaces).toEqual([]);
    expect(offers.findAll()).toHaveLength(2);
  });

  test('HU-11 CA3 · rechaza un 2x1 en un producto que se vende por peso', () => {
    const { service } = setUp();

    expect(() => service.saveOffer(offerRequest({ product: 'P-TOM', type: '2X1', percentage: undefined })))
      .toThrow('El 2x1 solo se admite en productos por unidad');
  });

  test('HU-11 CA3 · acepta un 2x1 en un producto que se vende por unidad', () => {
    const { service } = setUp();

    expect(service.saveOffer(offerRequest({ type: '2X1', percentage: undefined })).type).toBe('2X1');
  });

  // Valores límite del periodo (CU-11, 3a): el mismo día sí, un día antes no.
  test('HU-11 CU-11 3a · acepta una oferta que empieza y acaba el mismo día', () => {
    const { service } = setUp();

    expect(service.saveOffer(offerRequest({ start: '2026-12-24', end: '2026-12-24' })).end).toBe('2026-12-24');
  });

  test('HU-11 CU-11 3a · rechaza una oferta que acaba el día antes de empezar', () => {
    const { service } = setUp();

    expect(() => service.saveOffer(offerRequest({ start: '2026-12-24', end: '2026-12-23' })))
      .toThrow('La fecha de fin no puede ser anterior a la de inicio');
  });

  // Entradas inválidas.
  test('HU-11 RN-05 · rechaza un tipo de oferta no permitido', () => {
    const { service } = setUp();

    expect(() => service.saveOffer(offerRequest({ type: '4X3' })))
      .toThrow('Tipo de oferta no permitido: solo porcentaje, 2x1, 3x2 o volumen');
  });

  test('HU-11 · rechaza con 404 un producto que no existe', () => {
    const { service } = setUp();

    expect(() => service.saveOffer(offerRequest({ product: 'P-XXX' })))
      .toThrow(expect.objectContaining({ status: 404, message: 'No existe el producto P-XXX' }));
  });

  test.each([
    ['sin producto', { product: undefined }],
    ['sin fechas', { start: undefined, end: undefined }],
    ['con una fecha que no existe', { end: '2026-02-30' }],
    ['con una fecha en otro formato', { start: '20/12/2026' }],
  ])('HU-11 · rechaza una oferta %s', (description, overrides) => {
    const { service } = setUp();

    expect(() => service.saveOffer(offerRequest(overrides)))
      .toThrow('Faltan datos de la oferta o no son válidos');
  });
});
