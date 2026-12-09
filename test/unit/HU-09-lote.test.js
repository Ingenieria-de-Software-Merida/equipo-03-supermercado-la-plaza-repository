const { Lote } = require('../../src/domain/Lote');

function crearLote(cambios = {}) {
  return new Lote({
    id: 'L1',
    codigoProducto: '8410000000011',
    fechaCaducidad: '2026-12-15',
    unidades: 10,
    precio: 2,
    ...cambios,
  });
}

describe('HU-09 Controlar caducidades · Lote', () => {
  test.each([
    ['2026-12-11', 4],
    ['2026-12-12', 3],
    ['2026-12-14', 1],
    ['2026-12-15', 0],
    ['2026-12-16', -1],
  ])('HU-09 RN-16 si hoy es %s faltan %i días para caducar', (hoy, dias) => {
    const lote = crearLote();

    const resultado = lote.diasParaCaducar(hoy);

    expect(resultado).toBe(dias);
  });

  test('HU-09 CA2 el lote sabe que caduca hoy', () => {
    const lote = crearLote();

    const resultado = lote.caducaHoy('2026-12-15');

    expect(resultado).toBe(true);
  });

  test('HU-09 CA2 el día anterior el lote todavía no caduca', () => {
    const lote = crearLote();

    const resultado = lote.caducaHoy('2026-12-14');

    expect(resultado).toBe(false);
  });

  test('HU-09 CA1 aplicar el 30 % dos veces no repite el descuento', () => {
    const lote = crearLote();
    lote.aplicarDescuento(30);

    const cambiado = lote.aplicarDescuento(30);

    expect(cambiado).toBe(false);
    expect(lote.descuentoAplicado).toBe(30);
  });

  test('HU-09 CA4 un lote con el 30 % pasa al 50 %', () => {
    const lote = crearLote({ descuentoAplicado: 30 });

    const cambiado = lote.aplicarDescuento(50);

    expect(cambiado).toBe(true);
    expect(lote.descuentoAplicado).toBe(50);
  });

  test('HU-09 CA2 un lote retirado queda marcado como retirado', () => {
    const lote = crearLote();

    lote.retirar();

    expect(lote.retirado).toBe(true);
  });

  test('HU-09 con una fecha mal escrita se rechaza', () => {
    const lote = crearLote();

    expect(() => lote.diasParaCaducar('15/12/2026')).toThrow('Fecha no válida');
  });
});

describe('HU-09 Controlar caducidades · precio del lote (RN-17)', () => {
  test('HU-09 CA1 con el 30 % de caducidad y una oferta del 20 % solo se aplica el 30 %', () => {
    const lote = crearLote({ descuentoAplicado: 30 });

    const precio = lote.precioFinal(20);

    expect(precio).toEqual({ precioBase: 2, descuento: 30, origen: 'caducidad', precioFinal: 1.4 });
  });

  test('HU-09 CA3 con una oferta del 40 % se mantiene el 40 % y no se aplica el 30 %', () => {
    const lote = crearLote({ descuentoAplicado: 30 });

    const precio = lote.precioFinal(40);

    expect(precio).toEqual({ precioBase: 2, descuento: 40, origen: 'oferta', precioFinal: 1.2 });
  });

  test('HU-09 CA3 con el 50 % de caducidad y una oferta del 40 % se aplica el 50 %', () => {
    const lote = crearLote({ descuentoAplicado: 50 });

    const precio = lote.precioFinal(40);

    expect(precio).toEqual({ precioBase: 2, descuento: 50, origen: 'caducidad', precioFinal: 1 });
  });

  test('HU-09 sin oferta ni descuento por caducidad se cobra el precio normal', () => {
    const lote = crearLote();

    const precio = lote.precioFinal();

    expect(precio).toEqual({ precioBase: 2, descuento: 0, origen: 'ninguno', precioFinal: 2 });
  });

  test('HU-09 CA2 un lote retirado no se puede vender', () => {
    const lote = crearLote({ retirado: true });

    expect(() => lote.precioFinal()).toThrow('Producto caducado: retirado de la venta');
  });

  test.each([-5, 120])('HU-09 una oferta del %i %% se rechaza', (porcentaje) => {
    const lote = crearLote({ descuentoAplicado: 30 });

    expect(() => lote.precioFinal(porcentaje)).toThrow('Porcentaje de oferta no válido');
  });
});