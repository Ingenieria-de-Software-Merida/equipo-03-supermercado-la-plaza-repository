// src/domain/LoyaltyPoints.js
// RF-09: un punto por cada euro pagado. La parte decimal se trunca (P-12):
// 18,90 € suman 18 puntos. Se redondea antes a céntimos para evitar errores de coma flotante.
function pointsFor(amountPaid) {
  const cents = Math.round(amountPaid * 100);
  return Math.floor(cents / 100);
}

module.exports = { pointsFor };
