# HU-18 · Cobrar venta (CU-17)

**Historia (SRS v1.2 §5):** Como cajero, quiero cobrar la venta, para finalizar la compra en el supermercado.

**Prioridad:** Must · **Responsable:** Anwar · **Rama:** `feature/HU-18-cobrar-venta`

**Requisitos y reglas:** RF-09, RNF-06, RNF-03 · cuestiones resueltas P-12 y P-25 · CU-17 flujos 2a y 2b (acta PE-09)

## Criterios de aceptación

El SRS v1.2 da dos criterios a la HU-18 (puntos sobre lo pagado y ticket con desglose). Los demás salen
del flujo principal y de los alternativos del CU-17 y de las cuestiones cerradas con el cliente, con
valores concretos para poder probarlos. Venta de ejemplo: 24 € que, tras una oferta de 6 €, se queda en 18 €.

| CA  | Dado / cuando / entonces | Origen |
|-----|--------------------------|--------|
| CA1 | Venta de 18 € con tarjeta de fidelización, el cliente entrega 20 € en efectivo → cambio de 2 €, venta cerrada, stock descontado y 18 puntos | SRS HU-18 CA1, CU-17 flujo principal |
| CA2 | Venta de 18 € pagada con un cheque regalo de 20 € → saldo del cheque 2 € y 18 puntos | CU-17 flujo principal, P-12 (acta PE-23) |
| CA3 | Puntos: uno por euro realmente pagado, sin decimales (18,90 € → 18); sin tarjeta, 0 puntos | RF-09, P-12 (acta PE-22) |
| CA4 | Pago con tarjeta: PuertoPagos solo recibe el importe y el identificador de operación; la venta guarda «autorizada» y la referencia, nunca datos de la tarjeta | RNF-06, SDD 2.4 |
| CA5 | Tarjeta rechazada → «Pago con tarjeta rechazado»; la venta sigue abierta y no cambia nada | CU-17 flujo 2a |
| CA6 | 9 € con tarjeta + 9 € en efectivo → «No se admite el pago mixto» | CU-17 flujo 2b, acta PE-09 |
| CA7 | Efectivo entregado menor que el total → «El importe entregado no cubre el total» (límite: 17,99 € no; 18 € sí, cambio 0) | SDD 2.4 (ImporteInsuficiente) |
| CA8 | Cheque con saldo 10 € para una venta de 18 € → «Saldo del cheque regalo insuficiente» (límite: 18 € sí) | SDD 2.4 (SaldoChequeInsuficiente) |
| CA9 | El ticket lleva cajero, base sin IVA, IVA, total, descuentos y medio de pago | SRS HU-18 CA2, P-25 (acta PE-13) |

IVA: el SRS no fija el tipo. Se asume el 21 % (`src/domain/Ticket.js`, `VAT_RATE`).

## Diseño (SDD)

| Capa | Fichero | SDD |
|------|---------|-----|
| HTTP | `src/http/saleRoutes.js` · `POST /sales/:id/payment` | 4.2 Secuencia 1, 5.3 |
| Servicio | `src/services/SaleChargeService.js` (`ServicioVentas.cobrar()`) | 2.1, 2.4 |
| Dominio | `src/domain/LoyaltyPoints.js`, `src/domain/Ticket.js`, `src/domain/Money.js` | 2.2 |
| PuertoPagos (falso) | `src/services/InMemoryPaymentGateway.js` | 2.3 Adapter, 2.4 |
| Repositorios | `src/repositories/InMemoryRepository.js` + `data/preloaded.json` | 3 |

Antes de cambiar nada se comprueba todo; si algo se rechaza, la venta sigue abierta y no se descuenta
stock, saldo ni se suman puntos (RNF-03).

## Respuestas

| Caso | Código | reason |
|------|--------|--------|
| Cobro aceptado | 201 | — (cuerpo: `change`, `points`, `payment`, `ticket`) |
| Faltan datos o no son válidos | 400 | Faltan datos del cobro o no son válidos |
| Cuerpo que no es JSON | 400 | El cuerpo de la petición no es JSON válido |
| CA6 · pago mixto | 400 | No se admite el pago mixto |
| CA7 · efectivo insuficiente | 400 | El importe entregado no cubre el total |
| Venta que no existe | 404 | No existe la venta 99 |
| Cheque que no existe | 404 | No existe el cheque regalo CH-9 |
| Venta ya cobrada | 409 | La venta ya está cobrada |
| CA5 · tarjeta rechazada | 409 | Pago con tarjeta rechazado |
| CA8 · saldo del cheque insuficiente | 409 | Saldo del cheque regalo insuficiente |
