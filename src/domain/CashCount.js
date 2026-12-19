const MAX_TOLERATED_DISCREPANCY = 5; // RN-10 y P-18: desde 5,00 € es incidencia

/** Estados de un arqueo (CU-19): correcto, con descuadre tolerado o con incidencia. */
const CashCountStatus = Object.freeze({
  CORRECT: 'CORRECT', // sin descuadre (CU-19, flujo 5a)
  DISCREPANCY: 'DISCREPANCY', // descuadre menor de 5 €: se registra sin incidencia (HU-20 CA2)
  INCIDENCE: 'INCIDENCE', // descuadre de 5 € o más: revisión del encargado (HU-20 CA1, RN-10)
});

/**
 * Redondea un importe a céntimos para que 0,1 + 0,2 sea 0,3.
 *
 * @param {number} amount Importe en euros.
 * @returns {number} El importe con dos decimales como máximo.
 */
function roundToCents(amount) {
  return Math.round(amount * 100) / 100;
}

/**
 * Arqueo de una caja al final del turno (SDD 2.2, clase Arqueo). Compara lo que debería
 * haber en la caja con lo que ha contado el cajero (RF-11) y guarda quién y cuándo (RNF-10).
 */
class CashCount {
  /**
   * @param {object} data
   * @param {number} [data.id] Identificador; lo pone el repositorio al guardarlo.
   * @param {number} data.register Número de la caja.
   * @param {number} data.cashier Id del empleado que hace el arqueo.
   * @param {string} data.dateTime Fecha y hora del arqueo (FechaHora).
   * @param {number} data.expected Importe esperado en efectivo (importeEsperado).
   * @param {number} data.counted Importe contado por el cajero (importeContado).
   */
  constructor({
    id, register, cashier, dateTime, expected, counted,
  }) {
    this.id = id;
    this.register = register;
    this.cashier = cashier;
    this.dateTime = dateTime;
    this.expected = expected;
    this.counted = counted;
  }

  /**
   * Descuadre (SDD 2.2, descuadre()): contado − esperado. Negativo si falta dinero y
   * positivo si sobra.
   *
   * @returns {number} El descuadre en euros, redondeado a céntimos.
   */
  discrepancy() {
    return roundToCents(this.counted - this.expected) || 0; // evita -0
  }

  /**
   * RN-10: un descuadre igual o superior a 5,00 €, falte o sobre dinero, requiere la
   * revisión del encargado.
   *
   * @returns {boolean} true si el arqueo es una incidencia.
   */
  requiresReview() {
    return Math.abs(this.discrepancy()) >= MAX_TOLERATED_DISCREPANCY;
  }

  /**
   * @returns {string} CORRECT, DISCREPANCY o INCIDENCE.
   */
  status() {
    if (this.discrepancy() === 0) {
      return CashCountStatus.CORRECT;
    }
    return this.requiresReview() ? CashCountStatus.INCIDENCE : CashCountStatus.DISCREPANCY;
  }

  /**
   * Lo que se envía en la respuesta HTTP: los datos guardados, el descuadre y el estado.
   *
   * @returns {object}
   */
  toJSON() {
    return {
      id: this.id,
      register: this.register,
      cashier: this.cashier,
      dateTime: this.dateTime,
      expected: this.expected,
      counted: this.counted,
      discrepancy: this.discrepancy(),
      status: this.status(),
    };
  }
}

module.exports = {
  CashCount, CashCountStatus, MAX_TOLERATED_DISCREPANCY, roundToCents,
};