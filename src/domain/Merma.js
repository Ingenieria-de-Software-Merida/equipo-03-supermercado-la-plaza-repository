const CAUSAS = ['caducidad', 'rotura', 'robo'];

/**
 * Producto perdido sin venderse (SDD 2.1 y 3.1, clase Merma; RF-06 y RF-07).
 */
class Merma {
  constructor({ codigoProducto, idLote = null, cantidad, causa, fecha }) {
    if (!CAUSAS.includes(causa)) {
      throw new Error('Causa de merma no válida');
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new Error('Cantidad de merma no válida');
    }
    this.codigoProducto = codigoProducto;
    this.idLote = idLote;
    this.cantidad = cantidad;
    this.causa = causa;
    this.fecha = fecha;
  }

  /** CA2: merma de todas las unidades de un lote que caduca hoy. */
  static porCaducidad(lote, fecha) {
    return new Merma({
      codigoProducto: lote.codigoProducto,
      idLote: lote.id,
      cantidad: lote.unidades,
      causa: 'caducidad',
      fecha,
    });
  }
}

module.exports = { Merma };