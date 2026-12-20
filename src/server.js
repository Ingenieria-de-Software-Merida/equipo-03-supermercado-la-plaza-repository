const data = require('../data/preloaded.json');
const { createApp } = require('./app');
const { systemClock } = require('./clock');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
const { SalesRepository } = require('./repositories/SalesRepository');
const { OfferRepository } = require('./repositories/OfferRepository');
const { InMemoryPaymentGateway } = require('./services/InMemoryPaymentGateway'); // HU-18 · Cobrar venta: PuertoPagos
// La HU-20 también usa el servicio de avisos: esta línea se queda al quitar el tutorial.
const { InMemoryNoticeService } = require('./services/InMemoryNoticeService');

const PORT = process.env.PORT || 3000;

// Aquí se crean los repositorios en memoria con los datos precargados, el reloj real
// y las implementaciones falsas de los servicios externos.
const app = createApp({

  // HU-20 · Realizar el arqueo (notices: aviso al encargado si hay incidencia).
  notices: new InMemoryNoticeService(),
  // HU-19 · Registrar devolución y HU-20 · Realizar el arqueo: productos, cajas, empleados y
  // el repositorio de ventas (ventas, devoluciones y arqueos).
  products: new InMemoryRepository(data.products),
  registers: new InMemoryRepository(data.registers),
  employees: new InMemoryRepository(data.employees),
  sales: new SalesRepository({ sales: data.sales, refunds: data.refunds, cashCounts: data.cashCounts }),
  // HU-11 · Definir oferta temporal: ofertas (los productos son los de la HU-19).
  offers: new OfferRepository(data.offers),
  clock: systemClock,
  // HU-18 · Cobrar venta: tarjetas de fidelización, cheques regalo y PuertoPagos falso
  customers: new InMemoryRepository(data.customers),
  giftCheques: new InMemoryRepository(data.giftCheques),
  gateway: new InMemoryPaymentGateway({ approve: true }),
});

app.listen(PORT, () => {
  console.log(`Backend en marcha en http://localhost:${PORT}`);
});