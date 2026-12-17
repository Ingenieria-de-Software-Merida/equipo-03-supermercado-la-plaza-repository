// src/services/InMemoryPaymentGateway.js
// Implementación falsa de PuertoPagos para las pruebas y para npm start (RNF-06).
// Solo recibe el importe y el identificador de la operación: nunca datos de la tarjeta.
// Guarda cada cobro en «charges» para que las pruebas puedan mirarlos.
class InMemoryPaymentGateway {
  constructor({ approve = true } = {}) {
    this.approve = approve;
    this.charges = [];
  }

  charge({ amount, operationId }) {
    this.charges.push({ amount, operationId });
    if (!this.approve) {
      return { authorized: false };
    }
    return { authorized: true, reference: `PP-${String(this.charges.length).padStart(4, '0')}` };
  }
}

module.exports = { InMemoryPaymentGateway };
