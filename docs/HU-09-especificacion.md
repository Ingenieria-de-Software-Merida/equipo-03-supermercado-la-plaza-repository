# HU-09 · Controlar caducidades

Responsable: Francisco (Francisco-65) · Rama: `feature/HU-09` · Prioridad: Must

## Historia (SRS v1.2 · §5)

Como reloj del sistema, quiero aplicar rebajas por caducidad inminente, para dar salida al producto.

Caso de uso: **CU-09 · Controlar caducidades**. Requisitos y reglas: **RF-04**, **RF-05**, **RF-06**, **RN-01**, **P-05**, **P-06**.

## Criterios de aceptación, con sus valores

| Criterio | Dado | Cuando | Entonces |
|---|---|---|---|
| **CA1** | Un lote a 3 días de caducar con una oferta vigente del 20 % | El sistema aplica el 30 % de caducidad | Solo se aplica el 30 %, el que más descuenta: no se acumula con la oferta (RN-01, P-05) |
| **CA2** | Un lote que caduca hoy | Se ejecuta el control diario (P-06) | Se retira de la venta y se anota como merma por caducidad (RF-06) |
| **CA3** | Un lote a 3 días de caducar con una oferta vigente del 40 % | El sistema evalúa el precio | Se mantiene el 40 %, el que más descuenta, y no se aplica el 30 % de caducidad |
| **CA4** | Un lote a 1 día de caducar | Se ejecuta el control diario | Recibe el 50 % (RF-05). Si ya tenía el 30 %, pasa al 50 % |

CA4 no está en la HU-09 del SRS: sale de RF-05, que la matriz de trazabilidad asigna a esta historia.

## Reglas

- **RF-04.** A 3 días (o menos) de caducar, descuento del 30 %. A 4 días, ninguno.
- **RF-05.** El día anterior a la caducidad, descuento del 50 %.
- **RF-06.** El día de caducidad (o después), el lote se retira de la venta y se anota como merma con causa `caducidad`.
- **RN-01 y P-05.** El descuento por caducidad y una oferta no se acumulan: se aplica el que deja el precio más bajo.
- Ejecutar el control dos veces el mismo día no repite descuentos ni mermas: un descuento solo cambia si el nuevo es mayor.
- Se cuentan días de calendario, sin hora, para que el resultado sea el mismo en local y en la CI.

## Apartados del SDD

| Apartado | Pieza | Código |
|---|---|---|
| 2.2 · Clases (CRC Lote) | `Lote`: días para caducar, descuento aplicado, retirada y precio final con oferta | `src/domain/Lote.js` |
| 2.2 y 3.1 · Clases y datos (Merma) | `Merma`: producto, lote, cantidad, causa y fecha | `src/domain/Merma.js` |
| 2.3 · Strategy (ADR-03) | `PoliticaCaducidad` → `PoliticaCaducidadEscalonada`: 30 % a 3 días, 50 % a 1 día y retirada el día de caducidad | `src/domain/PoliticaCaducidadEscalonada.js` |
| 2.4 · Contratos | `ServicioCaducidades.ejecutarControlDiario()` | `src/services/ServicioCaducidades.js` |
| 4.1 y 4.2 · Actividad y secuencia 3 | El reloj del sistema dispara el control diario | `src/http/caducidadesRoutes.js` |

## Endpoints

### `POST /caducidades/control-diario`

Ejecuta el control diario. Cuerpo opcional: `{ "fecha": "AAAA-MM-DD" }`; sin fecha, usa el día del reloj.

| Caso | Código | Cuerpo |
|---|---|---|
| Control hecho | `200` | `{ "fecha": "2026-12-12", "descontados": [{ "id": "L1", "porcentaje": 30 }], "retirados": ["L2"] }` |
| Fecha mal escrita | `400` | `{ "reason": "Fecha no válida" }` |

### `GET /lotes/:id/precio?oferta=20`

Precio de venta de un lote con la oferta vigente de su producto (`oferta`, en porcentaje; sin ella, 0).

| Caso | Código | Cuerpo |
|---|---|---|
| Lote a la venta (CA1: 30 % de caducidad y oferta del 20 %) | `200` | `{ "id": "L1", "precioBase": 2, "descuento": 30, "origen": "caducidad", "precioFinal": 1.4 }` |
| Lote retirado (CA2) | `409` | `{ "reason": "Producto caducado: retirado de la venta" }` |
| Lote inexistente | `404` | `{ "reason": "No existe el lote" }` |
| Oferta fuera de 0 a 100 | `400` | `{ "reason": "Porcentaje de oferta no válido" }` |

## Pruebas

- `test/unit/HU-09-controlar-caducidades.test.js`: 44 pruebas contra `PoliticaCaducidadEscalonada`, `Lote`, `Merma` y `ServicioCaducidades`. Incluyen los límites de días (4 días: nada; 3 días: 30 %; 1 día: 50 %; el mismo día: retirada), la combinación con ofertas del 20 % y del 40 %, y que repetir el control no duplica nada.
- `test/http/HU-09-caducidades.test.js`: 9 pruebas HTTP contra los dos endpoints, que comprueban el código de estado y el cuerpo, incluido el motivo en los rechazos.

Para ejecutar solo las de esta historia: `npx jest -t "HU-09"`.

## Datos

`createApp` recibe `lotes` y `mermas` (dos `InMemoryRepository`) y `clock`. Cada lote es un `Lote`: `{ id, codigoProducto, fechaCaducidad, unidades, precio, descuentoAplicado, retirado }`.
