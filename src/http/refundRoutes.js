const express = require('express');

/**
 * Rutas de la HU-19 (SDD 5.3, módulo Caja). No tienen reglas: pasan la petición al
 * servicio y responden con lo que devuelve. Si el servicio lanza un BusinessRuleError,
 * createApp responde con su código y su motivo.
 *
 * @param {import('../services/CashRegisterService').CashRegisterService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /refunds.
 */
function createRefundRoutes(service) {
  const routes = express.Router();

  routes.post('/', (req, res) => {
    const refund = service.registerRefund(req.body);
    res.status(201).json(refund);
  });

  return routes;
}

module.exports = { createRefundRoutes };
