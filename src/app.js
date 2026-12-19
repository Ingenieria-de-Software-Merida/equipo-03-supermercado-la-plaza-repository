const express = require('express');
const { BusinessRuleError } = require('./domain/BusinessRuleError');
// Tutorial HU-12: estas tres líneas se borran antes de la v1.0.0.
const { GeneralBookingPolicy } = require('./services/GeneralBookingPolicy');
const { RoomBookingService } = require('./services/RoomBookingService');
const { createRoomBookingRoutes } = require('./http/roomBookingRoutes');
// HU-09 · Controlar caducidades
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
const { ServicioCaducidades } = require('./services/ServicioCaducidades');
const { createCaducidadesRoutes } = require('./http/caducidadesRoutes');
// HU-19 · Registrar devolución (CU-18) y HU-20 · Realizar el arqueo (CU-19):
// las dos son del módulo Caja y usan el mismo ServicioCaja (SDD 2.2).
const { CashRegisterService } = require('./services/CashRegisterService');
const { createRefundRoutes } = require('./http/refundRoutes');
const { createCashCountRoutes } = require('./http/cashCountRoutes');
// HU-11 · Definir oferta temporal (CU-11).
const { InventoryService } = require('./services/InventoryService');
const { createOfferRoutes } = require('./http/offerRoutes');
// HU-18 · Cobrar venta (CU-17).
const { SaleChargeService } = require('./services/SaleChargeService');
const { createSaleRoutes } = require('./http/saleRoutes');
const { InMemoryPaymentGateway } = require('./services/InMemoryPaymentGateway');

/**
 * Crea la aplicación Express sin ponerla en marcha.
 * Así las pruebas HTTP la reciben con sus propios datos y la usan con Supertest
 * sin abrir ningún puerto.
 *
 * @param {object} dependencies Repositorios en memoria, reloj y servicios externos
 *   que necesitan las rutas de cada historia.
 * @returns {import('express').Express} La aplicación, lista para escuchar o para probar.
 */
function createApp(dependencies = {}) {
  const app = express();
  app.use(express.json());

  // Rutas de cada historia (capa http): se crea su servicio con sus dependencias y se
  // montan sus rutas.
  // Tutorial HU-12 · Reservar sala: este bloque se borra antes de la v1.0.0.
  const roomBookingService = new RoomBookingService({
    rooms: dependencies.rooms,
    bookings: dependencies.bookings,
    notices: dependencies.notices,
    policy: new GeneralBookingPolicy({ clock: dependencies.clock }),
  });
  app.use('/room-bookings', createRoomBookingRoutes(roomBookingService));

  // HU-09 · Controlar caducidades
  const servicioCaducidades = new ServicioCaducidades({
    lotes: dependencies.lotes ?? new InMemoryRepository(),
    mermas: dependencies.mermas ?? new InMemoryRepository(),
    clock: dependencies.clock,
  });
  app.use(createCaducidadesRoutes(servicioCaducidades));

  // Módulo Caja, ServicioCaja: un solo servicio para las dos historias.
  // HU-19 · Registrar devolución (CU-18) y HU-20 · Realizar el arqueo (CU-19).
  const cashRegisterService = new CashRegisterService({
    products: dependencies.products,
    registers: dependencies.registers,
    employees: dependencies.employees,
    sales: dependencies.sales,
    notices: dependencies.notices, // HU-20: aviso al encargado si el descuadre es de 5 € o más
    clock: dependencies.clock,
  });
  app.use('/refunds', createRefundRoutes(cashRegisterService));
  app.use('/cash-counts', createCashCountRoutes(cashRegisterService));

  // HU-11 · Definir oferta temporal (CU-11): módulo Inventario, ServicioInventario.
  const inventoryService = new InventoryService({
    products: dependencies.products,
    offers: dependencies.offers,
  });
  app.use('/offers', createOfferRoutes(inventoryService));

  // HU-18 · Cobrar venta (CU-17): módulo Ventas, ServicioVentas.cobrar().
  const saleChargeService = new SaleChargeService({
    sales: dependencies.sales,
    products: dependencies.products,
    customers: dependencies.customers,
    giftCheques: dependencies.giftCheques,
    gateway: dependencies.gateway || new InMemoryPaymentGateway(),
    clock: dependencies.clock,
  });
  app.use('/sales', createSaleRoutes(saleChargeService));

  app.use((req, res) => {
    res.status(404).json({ reason: `No existe ${req.method} ${req.path}` });
  });

  // Convierte los errores en respuestas: un BusinessRuleError lleva su código y su motivo.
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