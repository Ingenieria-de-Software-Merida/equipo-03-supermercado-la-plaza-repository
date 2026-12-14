const express = require('express');

/**
 * Rutas de la HU-09 · Controlar caducidades.
 * Solo traducen: la petición al servicio y su resultado a la respuesta.
 * Los rechazos los lanza el servicio como BusinessRuleError y createApp los convierte.
 *
 * @param {ServicioCaducidades} servicio Servicio de la historia.
 * @returns {import('express').Router} Las rutas de la historia.
 */
function createCaducidadesRoutes(servicio) {
  const router = express.Router();

  // Ejecuta el control diario. Cuerpo opcional: { "fecha": "AAAA-MM-DD" }; sin fecha, hoy.
  router.post('/caducidades/control-diario', (req, res) => {
    const resumen = servicio.ejecutarControlDiario(req.body?.fecha);
    res.status(200).json(resumen);
  });

  // Precio de venta de un lote. Parámetro opcional: ?oferta=20 (porcentaje de la oferta vigente).
  router.get('/lotes/:id/precio', (req, res) => {
    const oferta = req.query.oferta === undefined ? 0 : Number(req.query.oferta);
    const precio = servicio.consultarPrecio(req.params.id, oferta);
    res.status(200).json(precio);
  });

  return router;
}

module.exports = { createCaducidadesRoutes };