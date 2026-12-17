const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { Lote } = require('../../src/domain/Lote');
const { fixedClock } = require('../../src/clock');

const HOY = '2026-12-12';

function lote(id, fechaCaducidad, cambios = {}) {
  return new Lote({ id, codigoProducto: `P-${id}`, fechaCaducidad, unidades: 5, precio: 2, ...cambios });
}

function buildApp(lotesIniciales = []) {
  const lotes = new InMemoryRepository(lotesIniciales);
  const mermas = new InMemoryRepository();
  const app = createApp({ lotes, mermas, clock: fixedClock(`${HOY}T10:00:00`) });
  return { app, lotes, mermas };
}

describe('HU-09 Controlar caducidades · POST /caducidades/control-diario', () => {
  test('HU-09 CA1 un lote a 3 días de caducar recibe el 30 %', async () => {
    const { app } = buildApp([lote('L1', '2026-12-15')]);

    const response = await request(app).post('/caducidades/control-diario').send({});

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ fecha: HOY, descontados: [{ id: 'L1', porcentaje: 30 }], retirados: [] });
  });

  test('HU-09 CA4 un lote a 1 día de caducar recibe el 50 %', async () => {
    const { app } = buildApp([lote('L1', '2026-12-13')]);

    const response = await request(app).post('/caducidades/control-diario').send({ fecha: HOY });

    expect(response.status).toBe(200);
    expect(response.body.descontados).toEqual([{ id: 'L1', porcentaje: 50 }]);
  });

  test('HU-09 CA2 un lote que caduca hoy se retira y se anota como merma', async () => {
    const { app, mermas } = buildApp([lote('L1', HOY)]);

    const response = await request(app).post('/caducidades/control-diario').send({ fecha: HOY });

    expect(response.status).toBe(200);
    expect(response.body.retirados).toEqual(['L1']);
    expect(mermas.findAll()).toHaveLength(1);
  });

  test('HU-09 con una fecha mal escrita responde 400', async () => {
    const { app } = buildApp();

    const response = await request(app).post('/caducidades/control-diario').send({ fecha: '12/12/2026' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Fecha no válida' });
  });
});

describe('HU-09 Controlar caducidades · GET /lotes/:id/precio', () => {
  test('HU-09 CA1 con el 30 % de caducidad y una oferta del 20 % se aplica solo el 30 %', async () => {
    const { app } = buildApp([lote('L1', '2026-12-15', { descuentoAplicado: 30 })]);

    const response = await request(app).get('/lotes/L1/precio?oferta=20');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 'L1', precioBase: 2, descuento: 30, origen: 'caducidad', precioFinal: 1.4 });
  });

  test('HU-09 CA3 con una oferta del 40 % se mantiene el 40 %', async () => {
    const { app } = buildApp([lote('L1', '2026-12-15', { descuentoAplicado: 30 })]);

    const response = await request(app).get('/lotes/L1/precio?oferta=40');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 'L1', precioBase: 2, descuento: 40, origen: 'oferta', precioFinal: 1.2 });
  });

  test('HU-09 CA2 un lote retirado responde 409', async () => {
    const { app } = buildApp([lote('L1', HOY, { retirado: true })]);

    const response = await request(app).get('/lotes/L1/precio');

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'Producto caducado: retirado de la venta' });
  });

  test('HU-09 un lote que no existe responde 404', async () => {
    const { app } = buildApp();

    const response = await request(app).get('/lotes/L9/precio');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'No existe el lote' });
  });

  test('HU-09 una oferta fuera de rango responde 400', async () => {
    const { app } = buildApp([lote('L1', '2026-12-15')]);

    const response = await request(app).get('/lotes/L1/precio?oferta=150');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Porcentaje de oferta no válido' });
  });
});