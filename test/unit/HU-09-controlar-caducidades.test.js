const { PoliticaCaducidadEscalonada } = require('../../src/domain/PoliticaCaducidadEscalonada');
const { Lote } = require('../../src/domain/Lote');
const { Merma } = require('../../src/domain/Merma');
const { ServicioCaducidades } = require('../../src/services/ServicioCaducidades');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { fixedClock } = require('../../src/clock');

const HOY = '2026-12-12';

// Lote válido que caduca el 15/12 y cuesta 2 €; cada prueba cambia solo lo que necesita.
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

// Lote con id y fecha de caducidad dados, para las pruebas del servicio.
function lote(id, fechaCaducidad, cambios = {}) {
  return new Lote({ id, codigoProducto: `P-${id}`, fechaCaducidad, unidades: 5, precio: 2, ...cambios });
}

// Repositorios y servicio nuevos para cada prueba, con el reloj parado en HOY.
function setUp(lotesIniciales) {
  const lotes = new InMemoryRepository(lotesIniciales);
  const mermas = new InMemoryRepository();
  const servicio = new ServicioCaducidades({ lotes, mermas, clock: fixedClock('2026-12-12T10:00:00') });
  return { servicio, lotes, mermas };
}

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

describe('HU-09 Controlar caducidades · ServicioCaducidades', () => {
  test('HU-09 CA1 un lote a 3 días de caducar recibe el 30 %', () => {
    const { servicio, lotes } = setUp([lote('L1', '2026-12-15')]);

    const resumen = servicio.ejecutarControlDiario(HOY);

    expect(lotes.findById('L1').descuentoAplicado).toBe(30);
    expect(resumen.descontados).toEqual([{ id: 'L1', porcentaje: 30 }]);
  });

  test('HU-09 CA4 un lote a 1 día de caducar recibe el 50 %', () => {
    const { servicio, lotes } = setUp([lote('L1', '2026-12-13')]);

    servicio.ejecutarControlDiario(HOY);

    expect(lotes.findById('L1').descuentoAplicado).toBe(50);
  });

  test('HU-09 CA2 un lote que caduca hoy se retira y se anota como merma', () => {
    const { servicio, lotes, mermas } = setUp([lote('L1', HOY)]);

    const resumen = servicio.ejecutarControlDiario(HOY);

    expect(lotes.findById('L1').retirado).toBe(true);
    expect(mermas.findAll()).toHaveLength(1);
    expect(mermas.findAll()[0]).toMatchObject({ idLote: 'L1', cantidad: 5, causa: 'caducidad', fecha: HOY });
    expect(resumen.retirados).toEqual(['L1']);
  });

  test('HU-09 CA1 un lote a 4 días de caducar no cambia', () => {
    const { servicio, lotes } = setUp([lote('L1', '2026-12-16')]);

    const resumen = servicio.ejecutarControlDiario(HOY);

    expect(lotes.findById('L1').descuentoAplicado).toBe(0);
    expect(resumen).toEqual({ fecha: HOY, descontados: [], retirados: [] });
  });

  test('HU-09 ejecutar el control dos veces el mismo día no repite descuentos ni mermas', () => {
    const { servicio, mermas } = setUp([lote('L1', '2026-12-15'), lote('L2', HOY)]);
    servicio.ejecutarControlDiario(HOY);

    const resumen = servicio.ejecutarControlDiario(HOY);

    expect(resumen).toEqual({ fecha: HOY, descontados: [], retirados: [] });
    expect(mermas.findAll()).toHaveLength(1);
  });

  test('HU-09 CA4 un lote que ya tenía el 30 % pasa al 50 % al quedar 1 día', () => {
    const { servicio, lotes } = setUp([lote('L1', '2026-12-13', { descuentoAplicado: 30 })]);

    const resumen = servicio.ejecutarControlDiario(HOY);

    expect(lotes.findById('L1').descuentoAplicado).toBe(50);
    expect(resumen.descontados).toEqual([{ id: 'L1', porcentaje: 50 }]);
  });
});

describe('HU-09 Controlar caducidades · fecha del control y precio', () => {
  test('HU-09 CA1 sin fecha, el control usa el día que marca el reloj', () => {
    const { servicio } = setUp([lote('L1', '2026-12-15')]);

    const resumen = servicio.ejecutarControlDiario();

    expect(resumen.fecha).toBe('2026-12-12');
    expect(resumen.descontados).toEqual([{ id: 'L1', porcentaje: 30 }]);
  });

  test.each(['ayer', '12/12/2026'])('HU-09 con la fecha %p el control se rechaza', (fecha) => {
    const { servicio } = setUp([]);

    expect(() => servicio.ejecutarControlDiario(fecha)).toThrow('Fecha no válida');
  });

  test('HU-09 CA1 el precio de un lote con el 30 % y una oferta del 20 % lleva el 30 %', () => {
    const { servicio } = setUp([lote('L1', '2026-12-15', { descuentoAplicado: 30 })]);

    const precio = servicio.consultarPrecio('L1', 20);

    expect(precio).toEqual({ id: 'L1', precioBase: 2, descuento: 30, origen: 'caducidad', precioFinal: 1.4 });
  });

  test('HU-09 CA3 el precio de un lote con el 30 % y una oferta del 40 % lleva el 40 %', () => {
    const { servicio } = setUp([lote('L1', '2026-12-15', { descuentoAplicado: 30 })]);

    const precio = servicio.consultarPrecio('L1', 40);

    expect(precio).toEqual({ id: 'L1', precioBase: 2, descuento: 40, origen: 'oferta', precioFinal: 1.2 });
  });

  test('HU-09 CA2 el precio de un lote retirado se rechaza', () => {
    const { servicio } = setUp([lote('L1', HOY, { retirado: true })]);

    expect(() => servicio.consultarPrecio('L1')).toThrow('Producto caducado: retirado de la venta');
  });

  test('HU-09 el precio de un lote que no existe se rechaza', () => {
    const { servicio } = setUp([]);

    expect(() => servicio.consultarPrecio('L9')).toThrow('No existe el lote');
  });

  test.each([-5, 150, NaN])('HU-09 una oferta del %p %% se rechaza', (oferta) => {
    const { servicio } = setUp([lote('L1', '2026-12-15')]);

    expect(() => servicio.consultarPrecio('L1', oferta)).toThrow('Porcentaje de oferta no válido');
  });
});