const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { fixedClock } = require('../../src/clock');

function buildOfferApp({ initialProducts = [], initialOffers = [] } = {}) {
  const products = new InMemoryRepository(
    initialProducts.length > 0
      ? initialProducts
      : [
          { id: 1, name: 'Leche entera 1L', saleType: 'unit', active: true },
          { id: 2, name: 'Queso curado al peso', saleType: 'weight', active: true },
        ]
  );
  const offers = new InMemoryRepository(initialOffers);

  const app = createApp({
    products,
    offers,
    clock: fixedClock('2026-12-09T10:00:00'),
  });

  return { app, products, offers };
}

describe('HU-11 · POST /offers', () => {
  test('HU-11 CA1 · responde 201 al crear una oferta válida por porcentaje', async () => {
    const { app } = buildOfferApp();

    const response = await request(app)
      .post('/offers')
      .send({
        productId: 1,
        type: 'percentage',
        discount: 20,
        startDate: '2026-12-10',
        endDate: '2026-12-20',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: 1,
      productId: 1,
      type: 'percentage',
      discount: 20,
      startDate: '2026-12-10',
      endDate: '2026-12-20',
    });
  });

  test('HU-11 CA2 · responde 201 y sustituye la oferta anterior si solapa en fechas', async () => {
    const { app, offers } = buildOfferApp({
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

    const response = await request(app)
      .post('/offers')
      .send({
        productId: 1,
        type: '3x2',
        startDate: '2026-12-15',
        endDate: '2026-12-25',
      });

    expect(response.status).toBe(201);
    expect(response.body.type).toBe('3x2');
    expect(offers.findAll((item) => item.productId === 1)).toHaveLength(1);
  });

  test('HU-11 CA3 · responde 400 al pedir 2x1 para un producto vendido por peso', async () => {
    const { app } = buildOfferApp();

    const response = await request(app)
      .post('/offers')
      .send({
        productId: 2,
        type: '2x1',
        startDate: '2026-12-10',
        endDate: '2026-12-15',
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      reason: 'No se puede aplicar una oferta 2x1 a un producto vendido por peso',
    });
  });

  test('HU-11 CA4 · responde 400 si la fecha de fin es anterior a la de inicio', async () => {
    const { app } = buildOfferApp();

    const response = await request(app)
      .post('/offers')
      .send({
        productId: 1,
        type: 'percentage',
        discount: 15,
        startDate: '2026-12-20',
        endDate: '2026-12-10',
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      reason: 'La fecha de fin no puede ser anterior a la fecha de inicio',
    });
  });
});