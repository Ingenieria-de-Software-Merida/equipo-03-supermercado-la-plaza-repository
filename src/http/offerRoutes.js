const express = require('express');

/**
 * Rutas de la HU-11 (SDD 5.3, módulo Inventario). No tienen reglas: pasan la petición al
 * servicio y responden con lo que devuelve. Si el servicio lanza un BusinessRuleError,
 * createApp responde con su código y su motivo.
 *
 * @param {import('../services/InventoryService').InventoryService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /offers.
 */
function createOfferRoutes(service) {
  const routes = express.Router();

  routes.post('/', (req, res) => {
    const offer = service.saveOffer(req.body);
    res.status(201).json(offer);
  });

  return routes;
}

module.exports = { createOfferRoutes };
