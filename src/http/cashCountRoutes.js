const express = require('express');

/**
 * Rutas de la HU-20 (módulo Caja). No tienen reglas: pasan la petición al servicio y
 * responden con lo que devuelve. Si el servicio lanza un BusinessRuleError, createApp
 * responde con su código y su motivo.
 *
 * @param {import('../services/CashRegisterService').CashRegisterService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /cash-counts.
 */
function createCashCountRoutes(service) {
  const routes = express.Router();

  routes.post('/', (req, res) => {
    const cashCount = service.performCashCount(req.body);
    res.status(201).json(cashCount);
  });

  return routes;
}

module.exports = { createCashCountRoutes };