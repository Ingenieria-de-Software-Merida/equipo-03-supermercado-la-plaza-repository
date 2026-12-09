const { ServicioCaducidades } = require('../../src/services/ServicioCaducidades');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { Lote } = require('../../src/domain/Lote');

const HOY = '2026-12-12';

function lote(id, fechaCaducidad, cambios = {}) {
  return new Lote({ id, codigoProducto: `P-${id}`, fechaCaducidad, unidades: 5, ...cambios });
}

function setUp(lotesIniciales) {
  const lotes = new InMemoryRepository(lotesIniciales);
  const mermas = new InMemoryRepository();
  const servicio = new ServicioCaducidades({ lotes, mermas });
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