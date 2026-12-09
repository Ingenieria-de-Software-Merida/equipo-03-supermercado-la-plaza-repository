const { PoliticaCaducidadEscalonada } = require('../../src/domain/PoliticaCaducidadEscalonada');

describe('HU-09 Controlar caducidades · política escalonada (RN-16)', () => {
  const politica = new PoliticaCaducidadEscalonada();

  test('HU-09 CA1 con 4 días para caducar no se aplica descuento', () => {
    const decision = politica.decidir(4);

    expect(decision).toEqual({ accion: 'ninguna', porcentaje: 0 });
  });

  test.each([3, 2])('HU-09 CA1 con %i días para caducar se aplica el 30 %%', (dias) => {
    const decision = politica.decidir(dias);

    expect(decision).toEqual({ accion: 'descuento', porcentaje: 30 });
  });

  test('HU-09 CA4 con 1 día para caducar se aplica el 50 %', () => {
    const decision = politica.decidir(1);

    expect(decision).toEqual({ accion: 'descuento', porcentaje: 50 });
  });

  test.each([0, -1])('HU-09 CA2 con %i días para caducar el lote se retira', (dias) => {
    const decision = politica.decidir(dias);

    expect(decision).toEqual({ accion: 'retirar', porcentaje: 0 });
  });
});