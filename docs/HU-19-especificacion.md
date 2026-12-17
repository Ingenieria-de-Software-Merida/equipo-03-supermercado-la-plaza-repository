# HU-19 · Registrar devolución

Responsable: Néstor Pérez Pinilla · Rama: `feature/HU-19` · Prioridad: Must

## Historia (SRS v1.2 · §5)

Como cajero, quiero registrar una devolución, para atender reclamaciones de clientes.

Caso de uso: **CU-18 · Registrar devolución**. Requisitos y reglas: **RF-18**, **RN-04**, **P-17**, RF-09 (puntos).

## Criterios de aceptación, con sus valores

| Criterio | Dado | Cuando | Entonces |
|---|---|---|---|
| **CA1** | Un producto comprado hace menos de 15 días, con ticket | Proceso el ticket | Se reembolsa por el mismo medio de pago de la venta (efectivo, tarjeta o vale) (P-17) |
| **CA2** | Un producto fresco sin defecto | Intento devolverlo | Se rechaza: «Los productos frescos sin defecto no admiten devolución» |
| **CA3** | Un producto fresco con defecto, comprado hace 3 días y con ticket | Registro la devolución | Se acepta, y el producto pasa a merma |
| **CA4** | Un cliente con tarjeta de fidelización que no trae el ticket | Solicita la devolución | Se rechaza: «El ticket es obligatorio para todos los clientes» |

## Reglas

- **RN-04.** Solo se devuelve durante los 15 días posteriores a la compra y con ticket. Se cuentan días de calendario: 15 días se acepta y 16 se rechaza («Han pasado más de 15 días desde la compra»).
- **P-17.** Se reembolsa por el mismo medio de pago. El producto vuelve al stock (`STOCK`) salvo que tenga defecto, en cuyo caso pasa a merma (`WASTE`). Se quitan los puntos ganados con lo devuelto: un punto por euro (RF-09). Los frescos sin defecto no se devuelven.
- **CU-18 paso 4.** El importe se calcula según lo pagado en la línea: precio de la línea ÷ unidades vendidas × unidades devueltas.
- **SDD 2.4, errores de `ServicioCaja.registrarDevolucion`.** Si el ticket no existe, se responde `404` («No existe el ticket T-9999»). Si se intenta devolver más de lo vendido, contando lo ya devuelto de ese ticket, se responde `400` («No se puede devolver más de lo vendido»).

## Apartados del SDD

| Apartado | Pieza | Código |
|---|---|---|
| 2.2 · Clases (CRC Devolución) | `Devolucion`: plazo, importe según lo pagado, empleado y fecha | `src/domain/Refund.js` |
| 2.2 · Clases (CRC ServicioCaja) | `ServicioCaja`: localizar la venta por el ticket, comprobar el plazo y dejar constancia de quién y cuándo | `src/services/CashRegisterService.js` |
| 2.4 · Contratos | `ServicioCaja.registrarDevolucion(numeroTicket, lineas, empleado)` | `CashRegisterService.registerRefund(request)` |
| 2.1 y 3.1 · Datos | `RepositorioVentas`: ventas, devoluciones y arqueos | `src/repositories/SalesRepository.js` (`findSale`, `refundedQuantity`, `saveRefund`) |
| 3.2 · Integridad | RN-04 / RF-18: devolución solo sobre una venta existente y en plazo | comprobaciones del servicio |
| 5.3 · Módulo Caja | Devoluciones con ticket (CU-18) | `src/http/refundRoutes.js` → `POST /refunds` |

## Endpoint

`POST /refunds` · cuerpo: `{ "ticket": "T-0001", "register": 1, "cashier": 7, "lines": [{ "product": "P-DET", "quantity": 1, "defective": false }] }`

`register` es la caja en la que se hace la devolución: el arqueo (HU-20) la usa para restar del efectivo las devoluciones en efectivo.

| Caso | Código | Cuerpo |
|---|---|---|
| Aceptada (CA1, CA3) | `201` | La devolución: `id`, `ticket`, `register`, `cashier`, `dateTime`, `lines` (con `amount` y `destination`), `amount`, `method` y `pointsDeducted` |
| Sin ticket (CA4) | `400` | `{ "reason": "El ticket es obligatorio para todos los clientes" }` |
| Fresco sin defecto (CA2) | `400` | `{ "reason": "Los productos frescos sin defecto no admiten devolución" }` |
| Fuera de plazo (RN-04) | `400` | `{ "reason": "Han pasado más de 15 días desde la compra" }` |
| Más cantidad de la vendida | `400` | `{ "reason": "No se puede devolver más de lo vendido" }` |
| Producto que no está en el ticket | `400` | `{ "reason": "El producto P-XXX no está en el ticket T-0001" }` |
| Datos incompletos (sin caja, sin empleado o sin líneas) | `400` | `{ "reason": "Faltan datos de la devolución o no son válidos" }` |
| Caja inexistente | `400` | `{ "reason": "No existe la caja 9" }` |
| Empleado inexistente | `400` | `{ "reason": "No existe el empleado 99" }` |
| Ticket inexistente | `404` | `{ "reason": "No existe el ticket T-9999" }` |

## Pruebas

- `test/unit/HU-19-register-refund.test.js`: 21 pruebas contra `Refund`, `SalesRepository` y `CashRegisterService`.
- `test/http/HU-19-register-refund.test.js`: 17 pruebas HTTP contra `POST /refunds`.

Cada criterio (CA1 a CA4) y los límites de la RN-04 (15 y 16 días) se prueban en los dos niveles. Para ejecutar solo las de esta historia: `npx jest -t "HU-19"`.

## Datos

`createApp` recibe `products`, `registers`, `employees`, `sales` (un `SalesRepository` con las colecciones `sales` y `refunds`) y `clock`. Los datos precargados están en `data/preloaded.json`:

| Colección | Qué contiene |
|---|---|
| `products` | Productos: `{ id, name, fresh }` |
| `registers` · `employees` | Cajas y empleados |
| `sales` | Ventas con su ticket: `{ id, register, cashier, dateTime, loyaltyCard, lines: [{ product, quantity, amount }], payments: [{ method, amount }] }` |
| `refunds` | Devoluciones registradas: `{ id, ticket, register, cashier, dateTime, lines, amount, method, pointsDeducted }` |
