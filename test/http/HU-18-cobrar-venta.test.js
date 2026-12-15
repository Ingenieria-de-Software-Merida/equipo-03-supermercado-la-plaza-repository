const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { InMemoryPaymentGateway } = require('../../src/services/InMemoryPaymentGateway');
const { fixedClock } = require('../../src/clock');

// Pruebas HTTP de la HU-18 · Cobrar venta (CU-17).
// Comprueban el endpoint completo (ruta, servicio y repositorios) a través de peticiones
// reales con Supertest, sin arrancar el servidor ni abrir ningún puerto.
// Cada una comprueba el código de estado y el cuerpo de la respuesta, incluido el texto
// del criterio en los rechazos.

// Crea la aplicación con sus propios datos para cada prueba: una venta abierta de 18 €
// (24 € antes de la oferta) con la tarjeta T1, y el cheque regalo CH-1.
function buildApp({ approve = true, chequeBalance = 20, sale = {} } = {}) {
  return createApp({
    sales: new InMemoryRepository([{
      id: 1,
      status: 'OPEN',
      gross: 24,
      total: 18,
      discounts: [{ name: 'Oferta', amount: 6 }],
      lines: [{ product: 'P1', quantity: 2 }],
      loyaltyCard: 'T1',
      ...sale,
    }]),
    products: new InMemoryRepository([{ id: 'P1', stock: 10 }]),
    customers: new InMemoryRepository([{ id: 'T1', points: 0 }]),
    giftCheques: new InMemoryRepository([{ id: 'CH-1', balance: chequeBalance }]),
    gateway: new InMemoryPaymentGateway({ approve }),
    clock: fixedClock('2026-12-15T10:00:00'),
  });
}

// Los cuerpos de la petición. Cada prueba elige el medio de pago que necesita.
const cash = (amount) => ({ cashier: 'C1', payments: [{ method: 'cash', amount }] });
const card = { cashier: 'C1', payments: [{ method: 'card' }] };
const cheque = { cashier: 'C1', payments: [{ method: 'giftCheque', code: 'CH-1' }] };

describe('HU-18 · POST /sales/:id/payment', () => {
  // Éxito: 201 y el resultado del cobro, con el cambio, los puntos y el ticket.
  test('HU-18 CA1 · responde 201 con el cambio y los puntos', async () => {
    const response = await request(buildApp()).post('/sales/1/payment').send(cash(20));

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ change: 2, points: 18 });
  });

  test('HU-18 CA2 · responde 201 al cobro con cheque regalo', async () => {
    const response = await request(buildApp()).post('/sales/1/payment').send(cheque);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ change: 0, points: 18 });
  });

  test('HU-18 CA3 · responde 201 sin puntos si la venta no tiene tarjeta', async () => {
    const response = await request(buildApp({ sale: { loyaltyCard: null } }))
      .post('/sales/1/payment')
      .send(cash(20));

    expect(response.status).toBe(201);
    expect(response.body.points).toBe(0);
  });

  test('HU-18 CA4 · responde 201 al cobro con tarjeta, sin datos de tarjeta en la respuesta', async () => {
    const response = await request(buildApp()).post('/sales/1/payment').send(card);

    expect(response.status).toBe(201);
    expect(JSON.stringify(response.body)).not.toMatch(/cardNumber|expiry|cvv|caducidad/i);
  });

  test('HU-18 CA9 · responde 201 con el ticket completo', async () => {
    const response = await request(buildApp()).post('/sales/1/payment').send(cash(20));

    expect(response.status).toBe(201);
    expect(response.body.ticket).toEqual({
      cashier: 'C1',
      base: 14.88,
      vat: 3.12,
      total: 18,
      discounts: [{ name: 'Oferta', amount: 6 }],
      paymentMethod: 'efectivo',
    });
  });

  // Rechazos: un código 4xx y el texto del criterio en «reason».
  test('HU-18 CA5 · responde 409 si el proveedor rechaza la tarjeta', async () => {
    const response = await request(buildApp({ approve: false })).post('/sales/1/payment').send(card);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'Pago con tarjeta rechazado' });
  });

  test('HU-18 CA6 · responde 400 al pago mixto', async () => {
    const response = await request(buildApp())
      .post('/sales/1/payment')
      .send({
        cashier: 'C1',
        payments: [{ method: 'card', amount: 9 }, { method: 'cash', amount: 9 }],
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No se admite el pago mixto' });
  });

  test.each([
    [10, 400],
    [17.99, 400],
    [18, 201],
    [20, 201],
  ])('HU-18 CA7 · efectivo entregado %p €: responde %i', async (given, status) => {
    const response = await request(buildApp()).post('/sales/1/payment').send(cash(given));

    expect(response.status).toBe(status);
    if (status === 400) {
      expect(response.body).toEqual({ reason: 'El importe entregado no cubre el total' });
    }
  });

  test('HU-18 CA8 · responde 409 si el saldo del cheque no llega', async () => {
    const response = await request(buildApp({ chequeBalance: 10 })).post('/sales/1/payment').send(cheque);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'Saldo del cheque regalo insuficiente' });
  });

  test('HU-18 · responde 409 al cobrar una venta que ya está cobrada', async () => {
    const response = await request(buildApp({ sale: { status: 'CLOSED' } }))
      .post('/sales/1/payment')
      .send(cash(20));

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'La venta ya está cobrada' });
  });

  // Entradas inválidas: lo que llegaría de un cliente que se equivoca.
  test('HU-18 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/sales/1/payment');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos del cobro o no son válidos' });
  });

  test('HU-18 · responde 400 a un cuerpo que no es JSON', async () => {
    const response = await request(buildApp())
      .post('/sales/1/payment')
      .set('Content-Type', 'application/json')
      .send('{no es json');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El cuerpo de la petición no es JSON válido' });
  });

  test('HU-18 · responde 404 a una venta que no existe', async () => {
    const response = await request(buildApp()).post('/sales/99/payment').send(cash(20));

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'No existe la venta 99' });
  });
});
