const { CashCount, CashCountStatus, MAX_TOLERATED_DISCREPANCY } = require('../../src/domain/CashCount');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { SalesRepository } = require('../../src/repositories/SalesRepository');
const { InMemoryNoticeService } = require('../../src/services/InMemoryNoticeService');
const { CashRegisterService } = require('../../src/services/CashRegisterService');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias de la HU-20 · Realizar el arqueo (CU-19, RF-11, RN-10).
// Siguen los seis bloques del tutorial:
//   1. Una clase del dominio (Arqueo).
//   2. Un criterio de aceptación, una prueba.
//   3. Particiones de equivalencia.
//   4. Valores límite.
//   5. Entradas inválidas.
//   6. Dobles de prueba para el servicio de avisos (mock y fake).
// Todas preparan sus propios datos y fijan «hoy» con fixedClock.
//
// Convenio: descuadre = contado − esperado. Negativo, falta dinero; positivo, sobra.
// RN-10: un descuadre igual o superior a 5,00 € (en valor absoluto) es incidencia.

const TODAY = '2026-12-07T21:00:00'; // fin del turno

// Ventas y devoluciones del turno de la caja 2. Lo que debería haber en el cajón es lo
// cobrado en efectivo menos lo devuelto en efectivo: 100 + 62,50 − 12,50 = 150,00 €.
// El pago con tarjeta y la venta de la caja 3 no cuentan.
const SALES = [
  { register: 2, cashier: 7, dateTime: '2026-12-07T15:10:00', payments: [{ method: 'CASH', amount: 100 }] },
  {
    register: 2,
    cashier: 7,
    dateTime: '2026-12-07T17:30:00',
    payments: [{ method: 'CASH', amount: 62.5 }, { method: 'CARD', amount: 20 }],
  },
  { register: 3, cashier: 8, dateTime: '2026-12-07T16:00:00', payments: [{ method: 'CASH', amount: 40 }] },
];
const REFUNDS = [
  { register: 2, cashier: 7, dateTime: '2026-12-07T19:00:00', method: 'CASH', amount: 12.5 },
];
const EXPECTED = 150;

// Prepara un servicio nuevo para cada prueba: cajas 2 y 3, la cajera 7 y las ventas del turno.
function setUp({
  sales = SALES, refunds = REFUNDS, cashCounts = [], notices = new InMemoryNoticeService(),
} = {}) {
  const registers = new InMemoryRepository([
    { id: 2, localMode: false },
    { id: 3, localMode: false },
  ]);
  const employees = new InMemoryRepository([{ id: 7, name: 'Lucía', profile: 'CAJERO' }]);
  const salesRepository = new SalesRepository({ sales, refunds, cashCounts });
  const service = new CashRegisterService({
    registers, employees, sales: salesRepository, notices, clock: fixedClock(TODAY),
  });
  return { service, salesRepository, notices };
}

// La solicitud de arqueo de la cajera 7 en la caja 2. Cada prueba cambia solo lo que necesita.
function cashCountRequest(changes = {}) {
  return {
    register: 2, cashier: 7, counted: EXPECTED, ...changes,
  };
}

// 1. Una clase del dominio: el Arqueo calcula su descuadre y su estado sin servicio ni
//    repositorios.
describe('HU-20 · CashCount (dominio)', () => {
  test.each([
    [150, 150, 0, CashCountStatus.CORRECT],
    [150, 147, -3, CashCountStatus.DISCREPANCY],
    [150, 153, 3, CashCountStatus.DISCREPANCY],
    [150, 142, -8, CashCountStatus.INCIDENCE],
    [150, 158, 8, CashCountStatus.INCIDENCE],
  ])('HU-20 RN-10 · esperado %s y contado %s: descuadre %s, estado %s', (expected, counted, discrepancy, status) => {
    const cashCount = new CashCount({
      register: 2, cashier: 7, dateTime: TODAY, expected, counted,
    });

    expect(cashCount.discrepancy()).toBe(discrepancy);
    expect(cashCount.status()).toBe(status);
  });

  test('HU-20 RN-10 · el límite de revisión es de 5 €', () => {
    expect(MAX_TOLERATED_DISCREPANCY).toBe(5);
  });

  test('HU-20 · el descuadre se redondea a céntimos', () => {
    const cashCount = new CashCount({
      register: 2, cashier: 7, dateTime: TODAY, expected: 0.3, counted: 0.1 + 0.2,
    });

    expect(cashCount.discrepancy()).toBe(0);
  });
});

describe('HU-20 · Realizar el arqueo (servicio)', () => {
  // 2. Un criterio, una prueba: los valores del SRS, el resultado y su efecto en los datos.
  test('HU-20 CA1 · con un descuadre de 8 € genera una incidencia para el encargado', () => {
    const { service, salesRepository, notices } = setUp();

    const cashCount = service.performCashCount(cashCountRequest({ counted: 142 }));

    expect(cashCount.discrepancy()).toBe(-8);
    expect(cashCount.status()).toBe(CashCountStatus.INCIDENCE);
    expect(salesRepository.cashCounts.findAll()).toHaveLength(1);
    expect(notices.pending).toHaveLength(1);
  });

  test('HU-20 CA2 · con un descuadre de 3 € lo registra sin generar incidencia', () => {
    const { service, salesRepository, notices } = setUp();

    const cashCount = service.performCashCount(cashCountRequest({ counted: 147 }));

    expect(cashCount.discrepancy()).toBe(-3);
    expect(cashCount.status()).toBe(CashCountStatus.DISCREPANCY);
    expect(salesRepository.cashCounts.findAll()).toHaveLength(1);
    expect(notices.pending).toHaveLength(0);
  });

  test('HU-20 CU-19 5a · sin descuadre se registra como correcto', () => {
    const { service, notices } = setUp();

    const cashCount = service.performCashCount(cashCountRequest());

    expect(cashCount.status()).toBe(CashCountStatus.CORRECT);
    expect(notices.pending).toHaveLength(0);
  });

  test('HU-20 CU-19 · registra el arqueo con la caja, el cajero, la fecha y los importes (RNF-10)', () => {
    const { service, salesRepository } = setUp();

    const cashCount = service.performCashCount(cashCountRequest({ counted: 142 }));

    expect(cashCount).toMatchObject({
      id: 1, register: 2, cashier: 7, expected: EXPECTED, counted: 142,
    });
    expect(new Date(cashCount.dateTime).toISOString()).toBe(new Date(TODAY).toISOString());
    expect(salesRepository.cashCounts.findById(1)).toBe(cashCount);
  });

  test('HU-20 CU-19 · el importe esperado es el efectivo cobrado menos el devuelto en esa caja', () => {
    const { service } = setUp();

    const cashCount = service.performCashCount(cashCountRequest());

    expect(cashCount.expected).toBe(EXPECTED);
  });

  test('HU-20 CU-19 · solo cuenta lo cobrado desde el arqueo anterior de la caja (el turno)', () => {
    const { service } = setUp({
      sales: [
        ...SALES,
        { register: 2, cashier: 9, dateTime: '2026-12-07T13:00:00', payments: [{ method: 'CASH', amount: 30 }] },
      ],
      cashCounts: [
        { register: 2, cashier: 9, dateTime: '2026-12-07T14:00:00', expected: 30, counted: 30 },
      ],
    });

    const cashCount = service.performCashCount(cashCountRequest());

    expect(cashCount.id).toBe(2);
    expect(cashCount.expected).toBe(EXPECTED);
  });

  test('HU-20 CU-19 · una caja sin movimientos espera 0 €', () => {
    const { service } = setUp({ sales: [], refunds: [] });

    const cashCount = service.performCashCount(cashCountRequest({ counted: 0 }));

    expect(cashCount.expected).toBe(0);
    expect(cashCount.status()).toBe(CashCountStatus.CORRECT);
  });

  // 3. Particiones de equivalencia: una prueba por clase de descuadre. Falta o sobra dinero
  //    se trata igual: cuenta el valor absoluto.
  test.each([
    ['sin descuadre', 150, CashCountStatus.CORRECT],
    ['falta menos de 5 €', 148, CashCountStatus.DISCREPANCY],
    ['sobra menos de 5 €', 152, CashCountStatus.DISCREPANCY],
    ['falta 5 € o más', 120, CashCountStatus.INCIDENCE],
    ['sobra 5 € o más', 180, CashCountStatus.INCIDENCE],
  ])('HU-20 RN-10 · partición «%s» (contado %s €): %s', (_, counted, status) => {
    const { service } = setUp();

    expect(service.performCashCount(cashCountRequest({ counted })).status()).toBe(status);
  });

  // 4. Valores límite: alrededor de 5,00 € por los dos lados y alrededor de 0.
  test.each([
    [145.01, -4.99, CashCountStatus.DISCREPANCY],
    [145, -5, CashCountStatus.INCIDENCE],
    [144.99, -5.01, CashCountStatus.INCIDENCE],
    [154.99, 4.99, CashCountStatus.DISCREPANCY],
    [155, 5, CashCountStatus.INCIDENCE],
    [149.99, -0.01, CashCountStatus.DISCREPANCY],
    [150.01, 0.01, CashCountStatus.DISCREPANCY],
  ])('HU-20 RN-10 · contado %s €: descuadre %s €, %s', (counted, discrepancy, status) => {
    const { service } = setUp();

    const cashCount = service.performCashCount(cashCountRequest({ counted }));

    expect(cashCount.discrepancy()).toBe(discrepancy);
    expect(cashCount.status()).toBe(status);
  });

  // 5. Entradas inválidas: se rechazan con 400 y no se guarda nada.
  test.each([
    ['sin datos', {}],
    ['sin importe contado', cashCountRequest({ counted: undefined })],
    ['con importe contado negativo', cashCountRequest({ counted: -1 })],
    ['con importe contado como texto', cashCountRequest({ counted: '142' })],
    ['con importe contado no finito', cashCountRequest({ counted: Infinity })],
    ['con una caja que no es un número entero', cashCountRequest({ register: 'dos' })],
    ['sin cajero', cashCountRequest({ cashier: undefined })],
  ])('HU-20 · rechaza una solicitud %s', (_, invalid) => {
    const { service, salesRepository } = setUp();

    expect(() => service.performCashCount(invalid)).toThrow('Faltan datos del arqueo o no son válidos');
    expect(salesRepository.cashCounts.findAll()).toHaveLength(0);
  });

  test('HU-20 · rechaza una caja que no existe con 400', () => {
    const { service, salesRepository } = setUp();

    expect(() => service.performCashCount(cashCountRequest({ register: 9 })))
      .toThrow(expect.objectContaining({ status: 400, message: 'No existe la caja 9' }));
    expect(salesRepository.cashCounts.findAll()).toHaveLength(0);
  });

  test('HU-20 · rechaza un cajero que no existe con 400', () => {
    const { service, salesRepository } = setUp();

    expect(() => service.performCashCount(cashCountRequest({ cashier: 99 })))
      .toThrow(expect.objectContaining({ status: 400, message: 'No existe el empleado 99' }));
    expect(salesRepository.cashCounts.findAll()).toHaveLength(0);
  });

  test('HU-20 · funciona sin argumento (sin datos)', () => {
    const { service } = setUp();

    expect(() => service.performCashCount()).toThrow('Faltan datos del arqueo o no son válidos');
  });
});

// 6. Dobles de prueba para ServicioAvisos (el aviso al encargado).
describe('HU-20 · Aviso al encargado (dobles de prueba)', () => {
  // Mock: comprueba la llamada exacta que hace el servicio.
  test('HU-20 CA1 · mock: avisa una vez al encargado con la caja y el descuadre', () => {
    const notices = { registerPendingNotice: jest.fn() };
    const { service } = setUp({ notices });

    service.performCashCount(cashCountRequest({ counted: 142 }));

    expect(notices.registerPendingNotice).toHaveBeenCalledTimes(1);
    expect(notices.registerPendingNotice).toHaveBeenCalledWith(
      'encargado',
      'Arqueo 1 de la caja 2: descuadre de -8.00 €. Revisión obligatoria del encargado',
    );
  });

  test('HU-20 CA2 · mock: con un descuadre de 3 € no avisa a nadie', () => {
    const notices = { registerPendingNotice: jest.fn() };
    const { service } = setUp({ notices });

    service.performCashCount(cashCountRequest({ counted: 147 }));

    expect(notices.registerPendingNotice).not.toHaveBeenCalled();
  });

  test('HU-20 · mock: si la solicitud se rechaza, no avisa a nadie', () => {
    const notices = { registerPendingNotice: jest.fn() };
    const { service } = setUp({ notices });

    expect(() => service.performCashCount(cashCountRequest({ register: 9 }))).toThrow();
    expect(notices.registerPendingNotice).not.toHaveBeenCalled();
  });

  // Fake: la implementación en memoria guarda el aviso y se puede consultar.
  test('HU-20 CA1 · fake: el aviso queda pendiente para el encargado', () => {
    const { service, notices } = setUp();

    service.performCashCount(cashCountRequest({ counted: 158 }));

    expect(notices.pending).toEqual([{
      user: 'encargado',
      message: 'Arqueo 1 de la caja 2: descuadre de 8.00 €. Revisión obligatoria del encargado',
    }]);
  });
});