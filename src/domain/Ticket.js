// src/domain/Ticket.js
// HU-18 CA9 · P-25 (acta PE-13): el ticket desglosa quién cobra, el importe antes de IVA,
// el IVA, el total con IVA, los descuentos aplicados y el medio de pago.
// IVA asumido: 21 %. El SRS no fija el tipo; si el equipo decide otro, se cambia aquí.
const { toCents, toEuros } = require('./Money');

const VAT_RATE = 0.21;

const PAYMENT_METHOD_NAMES = {
  cash: 'efectivo',
  card: 'tarjeta',
  giftCheque: 'cheque regalo',
};

function buildTicket({ cashier, total, discounts = [], method }) {
  const totalCents = toCents(total);
  const baseCents = Math.round(totalCents / (1 + VAT_RATE));
  return {
    cashier,
    base: toEuros(baseCents),
    vat: toEuros(totalCents - baseCents),
    total: toEuros(totalCents),
    discounts: discounts.map(({ name, amount }) => ({ name, amount })),
    paymentMethod: PAYMENT_METHOD_NAMES[method],
  };
}

module.exports = { buildTicket, VAT_RATE, PAYMENT_METHOD_NAMES };
