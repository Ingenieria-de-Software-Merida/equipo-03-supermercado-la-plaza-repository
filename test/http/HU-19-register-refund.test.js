const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { SalesRepository } = require('../../src/repositories/SalesRepository');
const { fixedClock } = require('../../src/clock');

// Pruebas HTTP de la HU-19 · Registrar devolución (CU-18).
// Comprueban el endpoint completo (ruta, servicio, dominio y repositorio) a través de
// peticiones reales con Supertest, sin arrancar el servidor ni abrir ningún puerto.
// Cada una comprueba el código de estado y el cuerpo de la respuesta, incluido el texto
// del criterio en los rechazos.

// «Hoy» es el 09/12/2026. Productos: uno de droguería y uno fresco.
const products = [
  { id: 'P-DET', name: 'Detergente 3 L', fresh: false },
  { id: 'P-FRE', name: 'Fresas 500 g', fresh: true },
];

// Una venta con su ticket (forma de docs/datos-compartidos.md). Cada prueba cambia solo lo
// que necesita. La línea del detergente: 2 unidades por 9 € (4,50 € cada una, lo pagado).
function sale(overrides = {}) {
  return {
    id: 'T-0001',
    register: 1,
    cashier: 7,
    dateTime: '2026-12-06T10:00:00',
    loyaltyCard: null,
    lines: [
      { product: 'P-DET', quantity: 2, amount: 9 },
      { product: 'P-FRE', quantity: 1, amount: 3.5 },
    ],
    payments: [{ method: 'CARD', amount: 12.5 }],
    ...overrides,
  };
}

// Crea la aplicación con sus propios datos para cada prueba.
function buildApp(sales = [sale()], refunds = []) {
  return createApp({
    products: new InMemoryRepository(products),
    registers: new InMemoryRepository([{ id: 1, localMode: false }]),
    employees: new InMemoryRepository([{ id: 7, name: 'Lucía', profile: 'CAJERO' }]),
    sales: new SalesRepository({ sales, refunds }),
    clock: fixedClock('2026-12-09T18:00:00'),
  });
}

// El cuerpo de la petición del CA1: una unidad de detergente del ticket T-0001, en la caja 1.
const body = {
  ticket: 'T-0001',
  register: 1,
  cashier: 7,
  lines: [{ product: 'P-DET', quantity: 1, defective: false }],
};

describe('HU-19 · POST /refunds', () => {
  // Éxito: 201 y la devolución completa, con su id, el importe y el medio de reembolso.
  test('HU-19 CA1 · responde 201 y reembolsa con el mismo medio de pago', async () => {
    const response = await request(buildApp()).post('/refunds').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 1,
      ticket: 'T-0001',
      register: 1,
      cashier: 7,
      dateTime: '2026-12-09T18:00:00',
      lines: [{
        product: 'P-DET', quantity: 1, amount: 4.5, destination: 'STOCK',
      }],
      amount: 4.5,
      method: 'CARD',
      pointsDeducted: 0,
    });
  });

  test('HU-19 CA1 · una venta en efectivo se reembolsa en efectivo', async () => {
    const app = buildApp([sale({ payments: [{ method: 'CASH', amount: 12.5 }] })]);

    const response = await request(app).post('/refunds').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ amount: 4.5, method: 'CASH' });
  });

  test('HU-19 CA1 · con tarjeta de fidelización se quitan los puntos ganados (P-17)', async () => {
    const app = buildApp([sale({ loyaltyCard: 'TF-07' })]);

    const response = await request(app)
      .post('/refunds')
      .send({ ...body, lines: [{ product: 'P-DET', quantity: 2 }] });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ amount: 9, pointsDeducted: 9 });
  });

  // Rechazos: un código 4xx y el texto del criterio en «reason».
  test('HU-19 CA2 · responde 400 a un producto fresco sin defecto', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, lines: [{ product: 'P-FRE', quantity: 1, defective: false }] });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Los productos frescos sin defecto no admiten devolución' });
  });

  test('HU-19 CA3 · responde 201 a un fresco con defecto comprado hace 3 días', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, lines: [{ product: 'P-FRE', quantity: 1, defective: true }] });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      amount: 3.5,
      lines: [{
        product: 'P-FRE', quantity: 1, amount: 3.5, destination: 'WASTE',
      }],
    });
  });

  test('HU-19 CA4 · responde 400 a un cliente con tarjeta que no trae el ticket', async () => {
    const response = await request(buildApp([sale({ loyaltyCard: 'TF-07' })]))
      .post('/refunds')
      .send({
        register: 1, cashier: 7, loyaltyCard: 'TF-07', lines: body.lines,
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El ticket es obligatorio para todos los clientes' });
  });

  // Valores límite de la RN-04: el plazo es de 15 días desde la compra.
  test('HU-19 RN-04 · responde 201 a una compra de hace 15 días', async () => {
    const app = buildApp([sale({ dateTime: '2026-11-24T20:00:00' })]);

    const response = await request(app).post('/refunds').send(body);

    expect(response.status).toBe(201);
  });

  test('HU-19 RN-04 · responde 400 a una compra de hace 16 días', async () => {
    const app = buildApp([sale({ dateTime: '2026-11-23T10:00:00' })]);

    const response = await request(app).post('/refunds').send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Han pasado más de 15 días desde la compra' });
  });

  // Errores del contrato (SDD 2.4): VentaNoEncontrada y CantidadSuperiorALaVendida.
  test('HU-19 · responde 404 a un ticket que no existe', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, ticket: 'T-9999' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'No existe el ticket T-9999' });
  });

  test('HU-19 · responde 400 si se devuelve más de lo vendido', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, lines: [{ product: 'P-DET', quantity: 3 }] });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No se puede devolver más de lo vendido' });
  });

  test('HU-19 · cuenta lo ya devuelto antes del mismo ticket', async () => {
    const previous = [{
      ticket: 'T-0001',
      register: 1,
      dateTime: '2026-12-07T10:00:00',
      method: 'CARD',
      amount: 9,
      lines: [{ product: 'P-DET', quantity: 2, amount: 9 }],
    }];

    const response = await request(buildApp([sale()], previous))
      .post('/refunds')
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No se puede devolver más de lo vendido' });
  });

  // Entradas inválidas: lo que llegaría de un cliente que se equivoca.
  test('HU-19 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/refunds');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El ticket es obligatorio para todos los clientes' });
  });

  test('HU-19 · responde 400 a una devolución sin líneas', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, lines: [] });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la devolución o no son válidos' });
  });

  test('HU-19 · responde 400 a una devolución sin caja', async () => {
    const { register, ...withoutRegister } = body;

    const response = await request(buildApp()).post('/refunds').send(withoutRegister);

    expect(register).toBe(1);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la devolución o no son válidos' });
  });

  test('HU-19 · responde 400 a una caja que no existe', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, register: 9 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No existe la caja 9' });
  });

  test('HU-19 · responde 400 a un empleado que no existe', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, cashier: 99 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No existe el empleado 99' });
  });

  test('HU-19 · responde 400 a un producto que no está en el ticket', async () => {
    const response = await request(buildApp())
      .post('/refunds')
      .send({ ...body, lines: [{ product: 'P-XXX', quantity: 1 }] });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El producto P-XXX no está en el ticket T-0001' });
  });
});
