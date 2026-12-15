// src/http/saleRoutes.js
// HU-18 · POST /sales/:id/payment. La ruta solo traduce: la petición al servicio y su
// resultado a la respuesta. Los errores los convierte createApp en { reason }.
const express = require('express');

// El id llega en la URL como texto ('1'); los ids numéricos se pasan como número.
const toId = (value) => (/^\d+$/.test(value) ? Number(value) : value);

function createSaleRoutes(saleChargeService) {
  const routes = express.Router();

  routes.post('/:id/payment', (req, res) => {
    const result = saleChargeService.charge(toId(req.params.id), req.body);
    res.status(201).json(result);
  });

  return routes;
}

module.exports = { createSaleRoutes };