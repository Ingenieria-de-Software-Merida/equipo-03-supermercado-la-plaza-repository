const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { SalesRepository } = require('../../src/repositories/SalesRepository');
const { InMemoryNoticeService } = require('../../src/services/InMemoryNoticeService');
const { fixedClock } = require('../../src/clock');

// Pruebas HTTP de la HU-20 · Realizar el arqueo (CU-19). Comprueban el endpoint completo
// (ruta, servicio, dominio y repositorio) con Supertest, sin abrir ningún puerto.
// Cada una comprueba el código de estado y el cuerpo de la respuesta.

const TODAY = '2026-12-07T21:00:00';

// Crea la aplicación con sus propios datos para cada prueba. En la caja 2 deberían
// quedar 150 € en efectivo: 100 + 62,50 cobrados − 12,50 devueltos.
function buildApp({ notices = new InMemoryNoticeService() } = {}) {
  return createApp({
    registers: new InMemoryRepository([{ id: 2, localMode: false }]),
    employees: new InMemoryRepository([{ id: 7, name: 'Lucía', profile: 'CAJERO' }]),
    sales: new SalesRepository({
      sales: [
        { register: 2, cashier: 7, dateTime: '2026-12-07T15:10:00', payments: [{ method: 'CASH', amount: 100 }] },
        {
          register: 2,
          cashier: 7,
          dateTime: '2026-12-07T17:30:00',
          payments: [{ method: 'CASH', amount: 62.5 }, { method: 'CARD', amount: 20 }],
        },
      ],
      refunds: [
        { register: 2, cashier: 7, dateTime: '2026-12-07T19:00:00', method: 'CASH', amount: 12.5 },
      ],
    }),
    notices,
    clock: fixedClock(TODAY),
  });
}

// El cuerpo de la petición del CA1. Cada prueba cambia solo lo que necesita.
const body = { register: 2, cashier: 7, counted: 142 };

describe('HU-20 · POST /cash-counts', () => {
  // Éxito: 201 con el arqueo registrado, su descuadre y su estado.
  test('HU-20 CA1 · responde 201 con el arqueo marcado como incidencia (descuadre de 8 €)', async () => {
    const notices = new InMemoryNoticeService();

    const response = await request(buildApp({ notices })).post('/cash-counts').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 1,
      register: 2,
      cashier: 7,
      dateTime: new Date(TODAY).toISOString(),
      expected: 150,
      counted: 142,
      discrepancy: -8,
      status: 'INCIDENCE',
    });
    expect(notices.pending).toHaveLength(1);
  });

  test('HU-20 CA2 · responde 201 sin incidencia con un descuadre de 3 €', async () => {
    const notices = new InMemoryNoticeService();

    const response = await request(buildApp({ notices }))
      .post('/cash-counts')
      .send({ ...body, counted: 147 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ expected: 150, counted: 147, discrepancy: -3, status: 'DISCREPANCY' });
    expect(notices.pending).toHaveLength(0);
  });

  test('HU-20 CU-19 5a · responde 201 con el arqueo correcto si no hay descuadre', async () => {
    const response = await request(buildApp())
      .post('/cash-counts')
      .send({ ...body, counted: 150 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ discrepancy: 0, status: 'CORRECT' });
  });

  test('HU-20 RN-10 · responde 201 con incidencia justo en el límite de 5 €', async () => {
    const response = await request(buildApp())
      .post('/cash-counts')
      .send({ ...body, counted: 145 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ discrepancy: -5, status: 'INCIDENCE' });
  });

  // Entradas inválidas: un código 4xx y el motivo en «reason».
  test('HU-20 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/cash-counts');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos del arqueo o no son válidos' });
  });

  test('HU-20 · responde 400 a un importe contado negativo', async () => {
    const response = await request(buildApp())
      .post('/cash-counts')
      .send({ ...body, counted: -10 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos del arqueo o no son válidos' });
  });

  test('HU-20 · responde 400 a una caja que no existe', async () => {
    const response = await request(buildApp())
      .post('/cash-counts')
      .send({ ...body, register: 9 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No existe la caja 9' });
  });

  test('HU-20 · responde 400 a un cajero que no existe', async () => {
    const response = await request(buildApp())
      .post('/cash-counts')
      .send({ ...body, cashier: 99 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No existe el empleado 99' });
  });
});