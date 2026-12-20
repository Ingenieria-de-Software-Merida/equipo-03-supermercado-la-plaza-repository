# HU-20 · Realizar arqueo

Responsable: Álvaro Sánchez López (AlvaroSanchezLopez) · Rama: `feature/HU-20` · Prioridad: Must

## Historia (SRS v1.2 · §5)

Como cajero, quiero realizar el arqueo, para cuadrar la caja al final del turno.

Caso de uso: **CU-19 · Realizar arqueo de caja**. Requisitos y reglas: **RF-11**, **RN-10**, **RNF-10**, **P-18**.

## Criterios de aceptación, con sus valores

| Criterio | Dado | Cuando | Entonces |
|---|---|---|---|
| **CA1** | Un conteo final con un descuadre de 8 € | Lo introduzco | Se genera una incidencia que revisa el encargado: el arqueo queda como `INCIDENCE` y se avisa al encargado |
| **CA2** | Un conteo final con un descuadre de 3 € | Lo introduzco | Se registra sin generar incidencia: el arqueo queda como `DISCREPANCY` y no se avisa a nadie |

## Reglas

- **RN-10 y P-18.** Un descuadre **igual o superior a 5,00 €**, falte o sobre dinero, requiere la revisión obligatoria del encargado. El límite se incluye: 5,00 € ya es incidencia.
- **CU-19, flujo 5a.** Sin descuadre, el arqueo se registra como correcto (`CORRECT`).
- **RF-11.** El descuadre es lo contado menos lo esperado: negativo si falta dinero y positivo si sobra. Se redondea a céntimos.
- **CU-19, paso 2.** Lo esperado es el efectivo cobrado (HU-18) menos el efectivo devuelto (HU-19) en esa caja desde su arqueo anterior, que marca el inicio del turno. Una caja sin movimientos espera 0 €.
- **RNF-10.** El arqueo guarda la caja, el cajero y la fecha y hora.

## Apartados del SDD

| Apartado | Pieza | Código |
|---|---|---|
| 2.2 · Clases (CRC Arqueo) | `Arqueo`: importe esperado, importe contado, `descuadre()` y estado | `src/domain/CashCount.js` |
| 2.2 · Clases (CRC ServicioCaja) | `ServicioCaja`: devoluciones (HU-19) y arqueo | `src/services/CashRegisterService.js` (`performCashCount`) |
| 2.1 y 3.1 · Datos (RepositorioVentas) | Ventas, devoluciones y arqueos | `src/repositories/SalesRepository.js` (`lastCashCount`, `expectedCash`, `saveCashCount`) |
| 2.4 · Contratos | Avisos al encargado (implementación falsa) | `src/services/InMemoryNoticeService.js` |
| 5.3 · Módulo Caja | Arqueo de caja (CU-19) | `src/http/cashCountRoutes.js` → `POST /cash-counts` |

## Endpoint

`POST /cash-counts` · cuerpo: `{ "register": 1, "cashier": 7, "counted": 128 }`

| Caso | Código | Cuerpo |
|---|---|---|
| Arqueo con incidencia (CA1) | `201` | `{ "id": 1, "register": 1, "cashier": 7, "dateTime": "…", "expected": 120, "counted": 128, "discrepancy": 8, "status": "INCIDENCE" }`, y se deja un aviso pendiente al encargado |
| Arqueo con descuadre tolerado (CA2) | `201` | El arqueo con `"discrepancy": 3` y `"status": "DISCREPANCY"` |
| Arqueo correcto (CU-19, 5a) | `201` | El arqueo con `"discrepancy": 0` y `"status": "CORRECT"` |
| Datos incompletos o importe negativo | `400` | `{ "reason": "Faltan datos del arqueo o no son válidos" }` |
| Caja inexistente | `400` | `{ "reason": "No existe la caja 9" }` |
| Cajero inexistente | `400` | `{ "reason": "No existe el empleado 99" }` |

## Pruebas

- `test/unit/HU-20-cash-count.test.js`: 40 pruebas contra `CashCount`, `SalesRepository` y `CashRegisterService`. Incluyen el límite de la RN-10 (4,99 € sin incidencia y 5,00 € con incidencia), descuadres en los dos sentidos, el cálculo de lo esperado por turno y dobles de prueba (mock y fake) para comprobar el aviso al encargado.
- `test/http/HU-20-cash-count.test.js`: 8 pruebas HTTP contra `POST /cash-counts`, que comprueban el código de estado y el cuerpo, incluido el motivo en los rechazos.

Para ejecutar solo las de esta historia: `npx jest -t "HU-20"`.

## Datos

`createApp` recibe `registers`, `employees`, `sales` (un `SalesRepository` con `sales`, `refunds` y `cashCounts`), `notices` y `clock`. En `data/preloaded.json` están las cajas 1 y 2, los cajeros 7 (Lucía) y 8 (Andrés) y las ventas y devoluciones de las otras historias de caja.
