/**
 * Política de caducidad escalonada (SDD 2.3, patrón Strategy).
 * RN-16: 30 % a 3 días, 50 % a 1 día y retirada el día de caducidad.
 */
class PoliticaCaducidadEscalonada {
  /**
   * @param {number} diasParaCaducar Días que faltan hasta la fecha de caducidad.
   * @returns {{accion: string, porcentaje: number}} Qué hacer con el lote.
   */
  decidir(diasParaCaducar) {
    if (diasParaCaducar <= 0) {
      return { accion: 'retirar', porcentaje: 0 };
    }
    if (diasParaCaducar === 1) {
      return { accion: 'descuento', porcentaje: 50 };
    }
    if (diasParaCaducar <= 3) {
      return { accion: 'descuento', porcentaje: 30 };
    }
    return { accion: 'ninguna', porcentaje: 0 };
  }
}

module.exports = { PoliticaCaducidadEscalonada };