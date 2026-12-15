const { pointsFor } = require('../../src/domain/LoyaltyPoints');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { InMemoryPaymentGateway } = require('../../src/services/InMemoryPaymentGateway');
const { SaleChargeService } = require('../../src/services/SaleChargeService');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias de la HU-18 · Cobrar venta (CU-17).
// Cada bloque comprueba un tipo de prueba, en este orden:
//   1. Una clase del dominio (los puntos).
//   2. Un criterio de aceptación, una prueba.
//   3. Particiones de equivalencia.
//   4. Valores límite.
//   5. Entradas inválidas.
//   6. Dobles de prueba para PuertoPagos (RNF-06).
// Todas preparan sus propios datos y fijan «hoy» con fixedClock: ninguna depende de otra,
// del día en que se ejecuta ni de data/preloaded.json.

const TODAY = '2026-12-15T10:00:00';

// Lee el único elemento de un repositorio (cada prueba crea uno solo de cada).
const only = (repository) => repository.findAll()[0];

// Prepara un servicio nuevo para cada prueba: una venta abierta de 18 € (24 € antes de la
// oferta), con tarjeta de fidelización T1 sin puntos, 10 unidades de P1 y el cheque CH-1.
function setUp({
  sale = {}, chequeBalance = 20, gateway = new InMemoryPaymentGateway(),
} = {}) {
  const sales = new InMemoryRepository([{
    id: 1,
    status: 'OPEN',
    gross: 24,
    total: 18,
    discounts: [{ name: 'Oferta', amount: 6 }],
    lines: [{ product: 'P1', quantity: 2 }],
    loyaltyCard: 'T1',
    ...sale,
  }]);
  const products = new InMemoryRepository([{ id: 'P1', stock: 10 }]);
  const customers = new InMemoryRepository([{ id: 'T1', points: 0 }]);
  const giftCheques = new InMemoryRepository([{ id: 'CH-1', balance: chequeBalance }]);
  const service = new SaleChargeService({
    sales, products, customers, giftCheques, gateway, clock: fixedClock(TODAY),
  });
  return {
    service, sales, products, customers, giftCheques, gateway,
  };
}

// Las solicitudes de cobro. Cada prueba elige el medio de pago que necesita.
const cash = (amount) => ({ cashier: 'C1', payments: [{ method: 'cash', amount }] });
const card = () => ({ cashier: 'C1', payments: [{ method: 'card' }] });
const cheque = (code = 'CH-1') => ({ cashier: 'C1', payments: [{ method: 'giftCheque', code }] });

// 1. Una clase del dominio: se llama a la función, sin servicio ni repositorios.
//    RF-09: un punto por cada euro pagado; la parte decimal se trunca (P-12).
describe('HU-18 · LoyaltyPoints (dominio)', () => {
  test.each([
    [24, 24],
    [18, 18],
    [18.9, 18],
    [18.99, 18],
    [0.99, 0],
    [0, 0],
  ])('HU-18 CA3 · %p € pagados suman %i puntos', (amount, expected) => {
    expect(pointsFor(amount)).toBe(expected);
  });
});

describe('HU-18 · Cobrar venta (servicio)', () => {
  // 2. Un criterio, una prueba: los valores del SRS, el resultado y su efecto en los datos.
  //    Tres partes separadas por una línea en blanco: preparar, ejecutar y comprobar.
  test('HU-18 CA1 · cobra en efectivo: cambio 2 € y 18 puntos sobre lo pagado', () => {
    const {
      service, sales, customers, products,
    } = setUp();

    const result = service.charge(1, cash(20));

    expect(result).toMatchObject({ change: 2, points: 18 });
    expect(only(sales).status).toBe('CLOSED');
    expect(only(customers).points).toBe(18);
    expect(only(products).stock).toBe(8);
  });

  test('HU-18 CA2 · cobra con cheque regalo: saldo 2 € y 18 puntos', () => {
    const { service, giftCheques, customers } = setUp();

    service.charge(1, cheque());

    expect(only(giftCheques).balance).toBe(2);
    expect(only(customers).points).toBe(18);
  });

  test('HU-18 CA3 · sin tarjeta de fidelización no suma ningún punto', () => {
    const { service, customers } = setUp({ sale: { loyaltyCard: null } });

    const result = service.charge(1, cash(20));

    expect(result.points).toBe(0);
    expect(only(customers).points).toBe(0);
  });

  test('HU-18 CA9 · el ticket lleva cajero, base, IVA, total, descuentos y medio de pago', () => {
    // IVA asumido: 21 % (18 € = 14,88 € de base + 3,12 € de IVA). Cambiadlo si P-25 fija otro.
    const { service } = setUp();

    const { ticket } = service.charge(1, cash(20));

    expect(ticket).toEqual({
      cashier: 'C1',
      base: 14.88,
      vat: 3.12,
      total: 18,
      discounts: [{ name: 'Oferta', amount: 6 }],
      paymentMethod: 'efectivo',
    });
  });

  // Rechazos: el texto exacto del criterio, la venta sigue abierta y no cambia nada.
  test('HU-18 CA5 · tarjeta rechazada: venta abierta, sin descontar stock ni sumar puntos', () => {
    const { service, sales, products, customers } = setUp({
      gateway: new InMemoryPaymentGateway({ approve: false }),
    });

    expect(() => service.charge(1, card())).toThrow('Pago con tarjeta rechazado');
    expect(only(sales).status).toBe('OPEN');
    expect(only(products).stock).toBe(10);
    expect(only(customers).points).toBe(0);
  });

  test('HU-18 CA6 · rechaza el pago mixto (9 € con tarjeta y 9 € en efectivo)', () => {
    const { service, sales, gateway } = setUp();
    const mixed = {
      cashier: 'C1',
      payments: [{ method: 'card', amount: 9 }, { method: 'cash', amount: 9 }],
    };

    expect(() => service.charge(1, mixed)).toThrow('No se admite el pago mixto');
    expect(only(sales).status).toBe('OPEN');
    expect(gateway.charges).toEqual([]);
  });

  test('HU-18 CA8 · rechaza un cheque con saldo 10 € para una venta de 18 €', () => {
    const { service, giftCheques, sales } = setUp({ chequeBalance: 10 });

    expect(() => service.charge(1, cheque())).toThrow('Saldo del cheque regalo insuficiente');
    expect(only(giftCheques).balance).toBe(10);
    expect(only(sales).status).toBe('OPEN');
  });

  // 3. Particiones de equivalencia: puntos según el importe de la venta (RF-09).
  //    Importe exacto, con decimales y menor de un euro; con tarjeta y sin ella.
  test.each([
    ['con tarjeta', 'T1', 18, 18],
    ['con tarjeta y decimales', 'T1', 18.9, 18],
    ['con tarjeta y menos de 1 €', 'T1', 0.9, 0],
    ['sin tarjeta', null, 18.9, 0],
  ])('HU-18 CA3 · venta %s, total %p €: suma %i puntos', (_case, loyaltyCard, total, expected) => {
    const { service, customers } = setUp({ sale: { loyaltyCard, total, gross: total, discounts: [] } });

    const result = service.charge(1, cash(20));

    expect(result.points).toBe(expected);
    expect(only(customers).points).toBe(expected);
  });

  // 4. Valores límite: el efectivo entregado se prueba a los dos lados de los 18 €.
  //    Con 18 € exactos el cambio es 0 €.
  test.each([
    [10, false],
    [17.99, false],
    [18, true],
    [20, true],
  ])('HU-18 CA7 · efectivo entregado %p €: aceptado = %s', (given, accepted) => {
    const { service } = setUp();
    const charge = () => service.charge(1, cash(given));

    if (accepted) {
      expect(charge().change).toBe(+(given - 18).toFixed(2));
    } else {
      expect(charge).toThrow('El importe entregado no cubre el total');
    }
  });

  //    El saldo del cheque: 10 € no llega, 18 € justos sí, 20 € sí.
  test.each([
    [10, false],
    [18, true],
    [20, true],
  ])('HU-18 CA8 · cheque con saldo %p €: aceptado = %s', (balance, accepted) => {
    const { service, giftCheques } = setUp({ chequeBalance: balance });
    const charge = () => service.charge(1, cheque());

    if (accepted) {
      charge();
      expect(only(giftCheques).balance).toBe(+(balance - 18).toFixed(2));
    } else {
      expect(charge).toThrow('Saldo del cheque regalo insuficiente');
    }
  });

  // 5. Entradas inválidas: datos que faltan, con un tipo equivocado o imposibles.
  //    Se rechazan antes de mirar las demás reglas y no se cobra nada.
  test.each([
    ['sin cajero', { cashier: undefined, payments: [{ method: 'cash', amount: 20 }] }],
    ['sin medios de pago', { cashier: 'C1', payments: [] }],
    ['con un medio de pago desconocido', { cashier: 'C1', payments: [{ method: 'bizum' }] }],
    ['con el efectivo en texto', { cashier: 'C1', payments: [{ method: 'cash', amount: 'veinte' }] }],
    ['con un efectivo negativo', { cashier: 'C1', payments: [{ method: 'cash', amount: -20 }] }],
  ])('HU-18 · rechaza un cobro %s', (_case, request) => {
    const { service, sales } = setUp();

    expect(() => service.charge(1, request)).toThrow('Faltan datos del cobro o no son válidos');
    expect(only(sales).status).toBe('OPEN');
  });

  test('HU-18 · rechaza una venta que no existe', () => {
    const { service } = setUp();

    expect(() => service.charge(99, cash(20))).toThrow('No existe la venta 99');
  });

  test('HU-18 · rechaza una venta que ya está cobrada', () => {
    const { service } = setUp({ sale: { status: 'CLOSED' } });

    expect(() => service.charge(1, cash(20))).toThrow('La venta ya está cobrada');
  });

  test('HU-18 · rechaza un cheque regalo que no existe', () => {
    const { service } = setUp();

    expect(() => service.charge(1, cheque('CH-9'))).toThrow('No existe el cheque regalo CH-9');
  });

  // 6. Dobles de prueba: el cobro con tarjeta va a PuertoPagos, un servicio externo.
  //    Con jest.fn() se crea un doble que registra cómo se le llama (un mock).
  //    CA4 / RNF-06: solo recibe el importe y el identificador de operación.
  test('HU-18 CA4 · PuertoPagos recibe solo el importe y el identificador de operación', () => {
    const gateway = { charge: jest.fn().mockReturnValue({ authorized: true, reference: 'PP-0001' }) };
    const { service } = setUp({ gateway });

    service.charge(1, card());

    expect(gateway.charge).toHaveBeenCalledTimes(1);
    expect(gateway.charge).toHaveBeenCalledWith({ amount: 18, operationId: expect.any(String) });
  });

  //    Con la implementación falsa del propio backend (un fake) se mira lo que ha guardado:
  //    solo «autorizada» y la referencia, sin número de tarjeta, caducidad ni CVV.
  test('HU-18 CA4 · la venta guarda «autorizada» y la referencia, sin datos de tarjeta', () => {
    const { service, sales } = setUp();

    service.charge(1, card());

    expect(only(sales).payment).toEqual({ status: 'autorizada', reference: 'PP-0001' });
    expect(JSON.stringify(only(sales))).not.toMatch(/cardNumber|expiry|cvv|caducidad/i);
  });

  test('HU-18 · el efectivo y el cheque no llaman a PuertoPagos', () => {
    const { service, gateway } = setUp();

    service.charge(1, cash(20));

    expect(gateway.charges).toEqual([]);
  });
});
