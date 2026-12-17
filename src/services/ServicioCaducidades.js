const { PoliticaCaducidadEscalonada } = require('../domain/PoliticaCaducidadEscalonada');
const { Merma } = require('../domain/Merma');
const { BusinessRuleError } = require('../domain/BusinessRuleError');

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha 'AAAA-MM-DD' del día que marca el reloj. */
function fechaDelReloj(clock) {
  const ahora = clock.now();
  const dosCifras = (numero) => String(numero).padStart(2, '0');
  return `${ahora.getFullYear()}-${dosCifras(ahora.getMonth() + 1)}-${dosCifras(ahora.getDate())}`;
}

/**
 * Control diario de caducidades (SDD 2.4, contrato ServicioCaducidades.ejecutarControlDiario;
 * SDD 4.2, secuencia 3). Lo dispara el reloj del sistema una vez al día.
 */
class ServicioCaducidades {
  /**
   * @param {object} deps
   * @param {InMemoryRepository} deps.lotes Repositorio de lotes.
   * @param {InMemoryRepository} deps.mermas Repositorio de mermas.
   * @param {{now: function(): Date}} [deps.clock] Reloj: da la fecha de hoy si no se indica.
   * @param {object} [deps.politica] Política de caducidad (patrón Strategy).
   */
  constructor({ lotes, mermas, clock, politica = new PoliticaCaducidadEscalonada() }) {
    this.lotes = lotes;
    this.mermas = mermas;
    this.clock = clock;
    this.politica = politica;
  }

  /**
   * @param {string} [fecha] Fecha del día, 'AAAA-MM-DD'. Sin ella, la del reloj.
   * @returns {{fecha: string, descontados: Array, retirados: Array}} Resumen del control.
   */
  ejecutarControlDiario(fecha = fechaDelReloj(this.clock)) {
    if (!FORMATO_FECHA.test(fecha)) {
      throw new BusinessRuleError(400, 'Fecha no válida');
    }

    const resumen = { fecha, descontados: [], retirados: [] };

    this.lotes.findAll((lote) => !lote.retirado).forEach((lote) => {
      const decision = this.politica.decidir(lote.diasParaCaducar(fecha));

      if (decision.accion === 'retirar') {
        lote.retirar();
        this.lotes.save(lote);
        this.mermas.save(Merma.porCaducidad(lote, fecha));
        resumen.retirados.push(lote.id);
      } else if (decision.accion === 'descuento' && lote.aplicarDescuento(decision.porcentaje)) {
        this.lotes.save(lote);
        resumen.descontados.push({ id: lote.id, porcentaje: decision.porcentaje });
      }
    });

    return resumen;
  }

  /**
   * CA1, CA2 y CA3: precio de venta de un lote con la oferta vigente de su producto.
   *
   * @param {string} idLote Identificador del lote.
   * @param {number} [porcentajeOferta] Porcentaje de la oferta vigente (0 si no hay).
   * @returns {{id, precioBase, descuento, origen, precioFinal}}
   */
  consultarPrecio(idLote, porcentajeOferta = 0) {
    const lote = this.lotes.findById(idLote);
    if (!lote) {
      throw new BusinessRuleError(404, 'No existe el lote');
    }
    if (lote.retirado) {
      throw new BusinessRuleError(409, 'Producto caducado: retirado de la venta');
    }
    if (!Number.isFinite(porcentajeOferta) || porcentajeOferta < 0 || porcentajeOferta > 100) {
      throw new BusinessRuleError(400, 'Porcentaje de oferta no válido');
    }
    return { id: lote.id, ...lote.precioFinal(porcentajeOferta) };
  }
}

module.exports = { ServicioCaducidades };