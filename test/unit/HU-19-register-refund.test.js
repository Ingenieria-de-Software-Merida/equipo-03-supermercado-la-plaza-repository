const { CashRegisterService } = require('../../src/services/CashRegisterService');
const { Refund, RefundDestination } = require('../../src/domain/Refund');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { SalesRepository } = require('../../src/repositories/SalesRepository');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias de la HU-19 · Registrar devolución (CU-18).
// Llaman directamente al servicio, al repositorio y a la clase del dominio, con sus propios
// datos y con «hoy» fijado en el 09/12/2026. Los rechazos comprueban el texto exacto del
// criterio.

const TODAY = '2026-12-09T18:00:00';

const products = [
  { id: 'P-DET', name: 'Detergente 3 L', fresh: false },
  { id: 'P-FRE', name: 'Fresas 500 g', fresh: true },
];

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

// Prepara el servicio con sus propios repositorios para cada prueba.
function setUp(sales = [sale()], refunds = []) {
  const salesRepository = new SalesRepository({ sales, refunds });
  const service = new CashRegisterService({
    products: new InMemoryRepository(products),
    registers: new InMemoryRepository([{ id: 1, localMode: false }]),
    employees: new InMemoryRepository([{ id: 7, name: 'Lucía', profile: 'CAJERO' }]),
    sales: salesRepository,
    clock: fixedClock(TODAY),
  });
  return { service, salesRepository };
}

function refundRequest(lines = [{ product: 'P-DET', quantity: 1, defective: false }]) {
  return {
    ticket: 'T-0001', register: 1, cashier: 7, lines,
  };
}

describe('HU-19 · Refund (dominio)', () => {
  test('HU-19 RN-04 · cuenta los días de calendario desde la compra', () => {
    expect(Refund.daysSincePurchase('2026-12-06T23:59:00', TODAY)).toBe(3);
  });

  test('HU-19 P-17 · un fresco sin defecto no se puede devolver', () => {
    expect(Refund.isReturnable({ fresh: true }, false)).toBe(false);
  });

  test('HU-19 P-17 · un fresco con defecto sí se puede devolver', () => {
    expect(Refund.isReturnable({ fresh: true }, true)).toBe(true);
  });

  test('HU-19 P-17 · un producto no fresco se puede devolver sin defecto', () => {
    expect(Refund.isReturnable({ fresh: false }, false)).toBe(true);
  });

  test('HU-19 CU-18 · el importe se calcula según lo pagado en la línea', () => {
    const refund = new Refund({
      sale: sale(), lines: [{ product: 'P-DET', quantity: 1 }], register: 1, cashier: 7, dateTime: TODAY,
    });

    expect(refund.amount).toBe(4.5);
  });
});

describe('HU-19 · SalesRepository', () => {
  test('HU-19 · suma las unidades ya devueltas de un producto de un ticket', () => {
    const repository = new SalesRepository({
      sales: [sale()],
      refunds: [
        { ticket: 'T-0001', lines: [{ product: 'P-DET', quantity: 1 }] },
        { ticket: 'T-0002', lines: [{ product: 'P-DET', quantity: 5 }] },
      ],
    });

    expect(repository.refundedQuantity('T-0001', 'P-DET')).toBe(1);
  });
});

describe('HU-19 · CashRegisterService.registerRefund', () => {
  // Un criterio, una prueba.
  test('HU-19 CA1 · en plazo, reembolsa con el mismo medio de pago', () => {
    const { service } = setUp();

    const refund = service.registerRefund(refundRequest());

    expect(refund).toMatchObject({
      id: 1, ticket: 'T-0001', register: 1, amount: 4.5, method: 'CARD', dateTime: TODAY,
    });
  });

  test('HU-19 CA1 · guarda la devolución en el repositorio de ventas', () => {
    const { service, salesRepository } = setUp();

    service.registerRefund(refundRequest());

    expect(salesRepository.refunds.findAll()).toHaveLength(1);
  });

  test('HU-19 CA1 · el producto sin defecto vuelve al stock', () => {
    const { service } = setUp();

    const refund = service.registerRefund(refundRequest());

    expect(refund.lines[0].destination).toBe(RefundDestination.STOCK);
  });

  test('HU-19 CA2 · rechaza un producto fresco sin defecto', () => {
    const { service } = setUp();

    expect(() => service.registerRefund(refundRequest([{ product: 'P-FRE', quantity: 1 }])))
      .toThrow('Los productos frescos sin defecto no admiten devolución');
  });

  test('HU-19 CA3 · acepta un fresco con defecto comprado hace 3 días y lo pasa a merma', () => {
    const { service } = setUp();

    const refund = service.registerRefund(
      refundRequest([{ product: 'P-FRE', quantity: 1, defective: true }]),
    );

    expect(refund.amount).toBe(3.5);
    expect(refund.lines[0].destination).toBe(RefundDestination.WASTE);
  });

  test('HU-19 CA4 · rechaza a un cliente con tarjeta que no trae el ticket', () => {
    const { service } = setUp([sale({ loyaltyCard: 'TF-07' })]);
    const { ticket, ...withoutTicket } = refundRequest();

    expect(ticket).toBe('T-0001');
    expect(() => service.registerRefund({ ...withoutTicket, loyaltyCard: 'TF-07' }))
      .toThrow('El ticket es obligatorio para todos los clientes');
  });

  // Valores límite de la RN-04: 15 días sí, 16 no.
  test('HU-19 RN-04 · acepta una compra de hace 15 días', () => {
    const { service } = setUp([sale({ dateTime: '2026-11-24T20:00:00' })]);

    expect(service.registerRefund(refundRequest()).amount).toBe(4.5);
  });

  test('HU-19 RN-04 · rechaza una compra de hace 16 días', () => {
    const { service } = setUp([sale({ dateTime: '2026-11-23T10:00:00' })]);

    expect(() => service.registerRefund(refundRequest()))
      .toThrow('Han pasado más de 15 días desde la compra');
  });

  // P-17: los puntos ganados se quitan, uno por euro devuelto.
  test('HU-19 P-17 · con tarjeta de fidelización quita los puntos ganados', () => {
    const { service } = setUp([sale({ loyaltyCard: 'TF-07' })]);

    const refund = service.registerRefund(refundRequest([{ product: 'P-DET', quantity: 2 }]));

    expect(refund.pointsDeducted).toBe(9);
  });

  test('HU-19 P-17 · sin tarjeta de fidelización no quita puntos', () => {
    const { service } = setUp();

    expect(service.registerRefund(refundRequest()).pointsDeducted).toBe(0);
  });

  // Errores del contrato (SDD 2.4).
  test('HU-19 · rechaza con 404 un ticket que no existe', () => {
    const { service } = setUp();

    expect(() => service.registerRefund({ ...refundRequest(), ticket: 'T-9999' }))
      .toThrow(expect.objectContaining({ status: 404, message: 'No existe el ticket T-9999' }));
  });

  test('HU-19 · rechaza devolver más de lo vendido, contando lo ya devuelto', () => {
    const previous = [{ ticket: 'T-0001', lines: [{ product: 'P-DET', quantity: 2, amount: 9 }] }];
    const { service } = setUp([sale()], previous);

    expect(() => service.registerRefund(refundRequest()))
      .toThrow('No se puede devolver más de lo vendido');
  });

  test('HU-19 · rechaza una devolución sin líneas', () => {
    const { service } = setUp();

    expect(() => service.registerRefund(refundRequest([])))
      .toThrow('Faltan datos de la devolución o no son válidos');
  });

  test('HU-19 · rechaza una caja que no existe', () => {
    const { service } = setUp();

    expect(() => service.registerRefund({ ...refundRequest(), register: 9 }))
      .toThrow('No existe la caja 9');
  });

  test('HU-19 · rechaza un empleado que no existe', () => {
    const { service } = setUp();

    expect(() => service.registerRefund({ ...refundRequest(), cashier: 99 }))
      .toThrow('No existe el empleado 99');
  });
});
