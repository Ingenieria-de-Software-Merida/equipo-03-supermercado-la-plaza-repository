const express = require('express');

function createOfferRoutes(offerService) {
  const router = express.Router();

  router.post('/', (req, res, next) => {
    try {
      const offer = offerService.defineOffer(req.body);
      res.status(201).json(offer);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createOfferRoutes };