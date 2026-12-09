const { Merma } = require('../../src/domain/Merma');
const { Lote } = require('../../src/domain/Lote');

describe('HU-09 Controlar caducidades · Merma', () => {
  test('HU-09 CA2 un lote caducado se anota como merma por caducidad', () => {
    const lote = new Lote({ id: 'L1', codigoProducto: '8410000000011', fechaCaducidad: '2026-12-15', unidades: 10 });

    const merma = Merma.porCaducidad(lote, '2026-12-15');

    expect(merma).toMatchObject({
      codigoProducto: '8410000000011',
      idLote: 'L1',
      cantidad: 10,
      causa: 'caducidad',
      fecha: '2026-12-15',
    });
  });

  test('HU-09 una merma con una causa que no existe se rechaza', () => {
    const datos = { codigoProducto: '8410000000011', cantidad: 2, causa: 'regalo', fecha: '2026-12-15' };

    expect(() => new Merma(datos)).toThrow('Causa de merma no válida');
  });

  test.each([0, -3])('HU-09 una merma con cantidad %i se rechaza', (cantidad) => {
    const datos = { codigoProducto: '8410000000011', cantidad, causa: 'caducidad', fecha: '2026-12-15' };

    expect(() => new Merma(datos)).toThrow('Cantidad de merma no válida');
  });
});