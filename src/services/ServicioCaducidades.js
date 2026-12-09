const { PoliticaCaducidadEscalonada } = require('../domain/PoliticaCaducidadEscalonada');
const { Merma } = require('../domain/Merma');

/**
 * Control diario de caducidades (SDD 2.4, contrato ServicioCaducidades.ejecutarControlDiario;
 * SDD 4.2, secuencia 3). Lo dispara el reloj del sistema una vez al día.
 */
class ServicioCaducidades {
  /**
   * @param {object} deps
   * @param {InMemoryRepository} deps.lotes Repositorio de lotes.
   * @param {InMemoryRepository} deps.mermas Repositorio de mermas.
   * @param {object} [deps.politica] Política de caducidad (patrón Strategy).
   */
  constructor({ lotes, mermas, politica = new PoliticaCaducidadEscalonada() }) {
    this.lotes = lotes;
    this.mermas = mermas;
    this.politica = politica;
  }

  /**
   * @param {string} fecha Fecha del día, 'AAAA-MM-DD'.
   * @returns {{fecha: string, descontados: Array, retirados: Array}} Resumen del control.
   */
  ejecutarControlDiario(fecha) {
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
}

module.exports = { ServicioCaducidades };