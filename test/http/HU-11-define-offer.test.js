const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { OfferRepository } = require('../../src/repositories/OfferRepository');

// Pruebas HTTP de la HU-11 · Definir oferta temporal (CU-11).
// Comprueban el endpoint completo (ruta, servicio, dominio y repositorio) a través de
// peticiones reales con Supertest, sin arrancar el servidor ni abrir ningún puerto.
// Cada una comprueba el código de estado y el cuerpo de la respuesta, incluido el texto
// del criterio en los rechazos.

// Un producto que se vende por unidad y otro que se vende por peso.
const products = [
  { id: 'P-DET', name: 'Detergente 3 L', soldBy: 'UNIT' },
  { id: 'P-TOM', name: 'Tomate pera', soldBy: 'WEIGHT' },
];

// Crea la aplicación con sus propios datos para cada prueba.
function buildApp(initialOffers = []) {
  return createApp({
    products: new InMemoryRepository(products),
    offers: new OfferRepository(initialOffers),
  });
}

// El cuerpo de la petición: un 20 % en el detergente del 20 al 31 de diciembre.
const body = {
  product: 'P-DET', type: 'PERCENTAGE', percentage: 20, start: '2026-12-20', end: '2026-12-31',
};

describe('HU-11 · POST /offers', () => {
  // Éxito: 201 y la oferta completa, con su id y las que sustituye.
  test('HU-11 RN-05 · responde 201 con la oferta del 20 % creada', async () => {
    const response = await request(buildApp()).post('/offers').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 1, ...body, replaces: [] });
  });

  test('HU-11 CA1 · responde 201 a una oferta por volumen con sus escalones', async () => {
    const tiers = [{ minQuantity: 3, unitPrice: 4 }, { minQuantity: 6, unitPrice: 3.5 }];

    const response = await request(buildApp())
      .post('/offers')
      .send({
        product: 'P-DET', type: 'VOLUME', tiers, start: '2026-12-20', end: '2026-12-31',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ type: 'VOLUME', tiers });
  });

  test('HU-11 CA2 · responde 201 y sustituye a la oferta que coincide en fechas (P-11)', async () => {
    const app = buildApp([{ id: 1, ...body }]);

    const response = await request(app)
      .post('/offers')
      .send({ ...body, percentage: 30, start: '2026-12-28', end: '2027-01-06' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ id: 2, percentage: 30, replaces: [1] });
  });

  test('HU-11 CA2 · responde 201 sin sustituir nada si empieza el día después de que acabe la otra', async () => {
    const app = buildApp([{ id: 1, ...body }]);

    const response = await request(app)
      .post('/offers')
      .send({ ...body, start: '2027-01-01', end: '2027-01-10' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ replaces: [] });
  });

  test('HU-11 CA3 · responde 201 a un 2x1 en un producto por unidad', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({
        product: 'P-DET', type: '2X1', start: '2026-12-20', end: '2026-12-31',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ type: '2X1' });
  });

  // Rechazos: un código 4xx y el texto del criterio en «reason».
  test('HU-11 CA1 · responde 400 a una oferta por volumen sin escalones', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({
        product: 'P-DET', type: 'VOLUME', start: '2026-12-20', end: '2026-12-31',
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Una oferta por volumen exige sus escalones con la cantidad mínima y el precio' });
  });

  test('HU-11 CA3 · responde 400 a un 2x1 en un producto que se vende por peso', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({
        product: 'P-TOM', type: '2X1', start: '2026-12-20', end: '2026-12-31',
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El 2x1 solo se admite en productos por unidad' });
  });

  test('HU-11 RN-05 · responde 400 a un porcentaje de 100', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({ ...body, percentage: 100 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El porcentaje de descuento tiene que estar entre 1 y 99' });
  });

  test('HU-11 RN-05 · responde 400 a un tipo de oferta no permitido', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({ ...body, type: '4X3' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Tipo de oferta no permitido: solo porcentaje, 2x1, 3x2 o volumen' });
  });

  test('HU-11 CU-11 3a · responde 400 si la fecha de fin es anterior a la de inicio', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({ ...body, start: '2026-12-24', end: '2026-12-23' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'La fecha de fin no puede ser anterior a la de inicio' });
  });

  // Entradas inválidas: lo que llegaría de un cliente que se equivoca.
  test('HU-11 · responde 404 a un producto que no existe', async () => {
    const response = await request(buildApp())
      .post('/offers')
      .send({ ...body, product: 'P-XXX' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'No existe el producto P-XXX' });
  });

  test('HU-11 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/offers');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la oferta o no son válidos' });
  });
});
