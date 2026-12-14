const data = require('../data/preloaded.json');
const { createApp } = require('./app');
const { systemClock } = require('./clock');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
const { SalesRepository } = require('./repositories/SalesRepository');
// La HU-20 también usa el servicio de avisos: esta línea se queda al quitar el tutorial.
const { InMemoryNoticeService } = require('./services/InMemoryNoticeService');
// Tutorial HU-12: esta línea se borra antes de la v1.0.0.
const { RoomBookingRepository } = require('./repositories/RoomBookingRepository');

const PORT = process.env.PORT || 3000;

// Aquí se crean los repositorios en memoria con los datos precargados, el reloj real
// y las implementaciones falsas de los servicios externos.
const app = createApp({
  // Tutorial HU-12: rooms y bookings se borran antes de la v1.0.0.
  rooms: new InMemoryRepository(data.rooms),
  bookings: new RoomBookingRepository(data.bookings),
  // HU-20 · Realizar el arqueo (notices: aviso al encargado si hay incidencia).
  notices: new InMemoryNoticeService(),
  registers: new InMemoryRepository(data.registers),
  employees: new InMemoryRepository(data.employees),
  sales: new SalesRepository({ sales: data.sales, refunds: data.refunds, cashCounts: data.cashCounts }),
  clock: systemClock,
});

app.listen(PORT, () => {
  console.log(`Backend en marcha en http://localhost:${PORT}`);
});