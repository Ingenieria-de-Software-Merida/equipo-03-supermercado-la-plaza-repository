const { ServicioCaducidades } = require('../../src/services/ServicioCaducidades');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { Lote } = require('../../src/domain/Lote');
const { fixedClock } = require('../../src/clock');

const HOY = '2026-12-12';

function lote(id, fechaCaducidad, cambios = {}) {
  return new Lote({ id, codigoProducto: `P-${id}`, fechaCaducidad, unidades: 5, precio: 2, ...cambios });
}

function setUp(lotesIniciales) {
  const lotes = new InMemoryRepository(lotesIniciales);
  const mermas = new InMemoryRepository();
  const servicio = new ServicioCaducidades({ lotes, mermas, clock: fixedClock('2026-12-12T10:00:00') });
  return { servicio, lotes, mermas };
}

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