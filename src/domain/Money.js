// src/domain/Money.js
// Los importes se calculan en céntimos enteros para evitar errores de coma flotante
// (0,1 + 0,2 no es 0,3 en JavaScript).
const toCents = (euros) => Math.round(euros * 100);
const toEuros = (cents) => cents / 100;

module.exports = { toCents, toEuros };
