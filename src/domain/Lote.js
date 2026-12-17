const MS_POR_DIA = 24 * 60 * 60 * 1000;

/**
 * Convierte una fecha 'AAAA-MM-DD' (o un Date) en el inicio de ese día en UTC.
 * Se trabaja con días sin hora para que el resultado sea el mismo en local y en la CI (UTC).
 */
function inicioDelDia(fecha) {
  const texto = fecha instanceof Date ? fecha.toISOString().slice(0, 10) : String(fecha);
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) {
    throw new Error('Fecha no válida');
  }
  return Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
}

/** Redondea a céntimos. */
function aCentimos(importe) {
  return Math.round(importe * 100) / 100;
}

/**
 * Lote de un producto con su fecha de caducidad (SDD 2.1 y 2.2, clase Lote).
 */
class Lote {
  constructor({ id, codigoProducto, fechaCaducidad, unidades, precio, descuentoAplicado = 0, retirado = false }) {
    this.id = id;
    this.codigoProducto = codigoProducto;
    this.fechaCaducidad = fechaCaducidad;
    this.unidades = unidades;
    this.precio = precio;
    this.descuentoAplicado = descuentoAplicado;
    this.retirado = retirado;
  }

  /** Días que faltan desde hoy hasta la caducidad (negativo si ya pasó). */
  diasParaCaducar(hoy) {
    return Math.round((inicioDelDia(this.fechaCaducidad) - inicioDelDia(hoy)) / MS_POR_DIA);
  }

  /** CA2: el lote caduca hoy o ya ha caducado. */
  caducaHoy(hoy) {
    return this.diasParaCaducar(hoy) <= 0;
  }

  /** No repite un descuento ya aplicado: solo cambia si el nuevo es mayor. Devuelve si ha cambiado. */
  aplicarDescuento(porcentaje) {
    if (porcentaje <= this.descuentoAplicado) {
      return false;
    }
    this.descuentoAplicado = porcentaje;
    return true;
  }

  /** CA2: el lote se retira de la venta. */
  retirar() {
    this.retirado = true;
  }

  /**
   * CA1 y CA3 (RN-17, P-05): el descuento por caducidad y la oferta no se acumulan;
   * se aplica el que deje el precio más bajo.
   *
   * @param {number} [porcentajeOferta] Porcentaje de la oferta vigente del producto (0 si no hay).
   * @returns {{precioBase: number, descuento: number, origen: string, precioFinal: number}}
   */
  precioFinal(porcentajeOferta = 0) {
    if (this.retirado) {
      throw new Error('Producto caducado: retirado de la venta');
    }
    if (typeof porcentajeOferta !== 'number' || porcentajeOferta < 0 || porcentajeOferta > 100) {
      throw new Error('Porcentaje de oferta no válido');
    }

    let descuento = 0;
    let origen = 'ninguno';
    if (this.descuentoAplicado > 0 && this.descuentoAplicado >= porcentajeOferta) {
      descuento = this.descuentoAplicado;
      origen = 'caducidad';
    } else if (porcentajeOferta > 0) {
      descuento = porcentajeOferta;
      origen = 'oferta';
    }

    return {
      precioBase: this.precio,
      descuento,
      origen,
      precioFinal: aCentimos(this.precio * (1 - descuento / 100)),
    };
  }
}

module.exports = { Lote };