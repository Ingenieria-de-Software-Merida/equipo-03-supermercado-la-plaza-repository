const express = require('express');
const { BusinessRuleError } = require('./domain/BusinessRuleError');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
const { OfferService } = require('./services/OfferService');
const { createOfferRoutes } = require('./http/offerRoutes');
// Tutorial HU-12: estas tres líneas se borran antes de la v1.0.0.
const { GeneralBookingPolicy } = require('./services/GeneralBookingPolicy');
const { RoomBookingService } = require('./services/RoomBookingService');
const { createRoomBookingRoutes } = require('./http/roomBookingRoutes');
// HU-19 · Registrar devolución (CU-18).
const { CashRegisterService } = require('./services/CashRegisterService');
const { createRefundRoutes } = require('./http/refundRoutes');

function createApp(dependencies = {}) {
  const app = express();
  app.use(express.json());

  const offerService = new OfferService({
    products: dependencies.products ?? new InMemoryRepository(),
    offers: dependencies.offers ?? new InMemoryRepository(),
    clock: dependencies.clock,
  });
  app.use('/offers', createOfferRoutes(offerService));

  // Tutorial HU-12 · Reservar sala: este bloque se borra antes de la v1.0.0.
  const roomBookingService = new RoomBookingService({
    rooms: dependencies.rooms,
    bookings: dependencies.bookings,
    notices: dependencies.notices,
    policy: new GeneralBookingPolicy({ clock: dependencies.clock }),
  });
  app.use('/room-bookings', createRoomBookingRoutes(roomBookingService));

  // HU-19 · Registrar devolución (CU-18): módulo Caja, ServicioCaja.
  const cashRegisterService = new CashRegisterService({
    products: dependencies.products,
    registers: dependencies.registers,
    employees: dependencies.employees,
    sales: dependencies.sales,
    clock: dependencies.clock,
  });
  app.use('/refunds', createRefundRoutes(cashRegisterService));

  app.use((req, res) => {
    res.status(404).json({ reason: `No existe ${req.method} ${req.path}` });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof BusinessRuleError) {
      res.status(error.status).json({ reason: error.message });
    } else if (error.type === 'entity.parse.failed') {
      res.status(400).json({ reason: 'El cuerpo de la petición no es JSON válido' });
    } else {
      console.error(error);
      res.status(500).json({ reason: 'Error interno del servidor' });
    }
  });

  return app;
}

module.exports = { createApp };