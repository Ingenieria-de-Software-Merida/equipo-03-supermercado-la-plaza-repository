# Supermercado La Plaza · MVP

Sistema de punto de venta del Supermercado La Plaza: este MVP construye el backend de las cajas, con el cobro de la venta (HU-18), las devoluciones (HU-19), el arqueo de caja (HU-20), las ofertas temporales (HU-11) y el control de caducidades (HU-09).

Equipo o estudiante: Equipo 03 (Francisco Javier Sánchez Zamora, Anwar Warrak Amar, Néstor Pérez Pinilla, Álvaro Sánchez López y José Ángel Sánchez Ballina) · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

## 1. Qué hace

### HU-19 · Registrar devolución

Como cajero, quiero registrar una devolución, para atender reclamaciones de clientes. (CU-18 · RF-18, RN-04, P-17)

- **CA1.** Un producto comprado hace menos de 15 días, con ticket, se reembolsa por el mismo medio de pago de la venta (efectivo, tarjeta o vale).
- **CA2.** Un producto fresco sin defecto no se devuelve: «Los productos frescos sin defecto no admiten devolución».
- **CA3.** Un producto fresco con defecto, comprado hace 3 días y con ticket, se acepta y pasa a merma.
- **CA4.** Sin ticket no hay devolución, aunque el cliente tenga tarjeta de fidelización: «El ticket es obligatorio para todos los clientes».
- **RN-04.** Plazo de 15 días de calendario desde la compra: a los 15 días se acepta y a los 16 se rechaza. Se quitan los puntos ganados con lo devuelto (P-17).

Especificación completa: [`docs/HU-19-especificacion.md`](docs/HU-19-especificacion.md).

### HU-11 · Definir oferta temporal

Como responsable de compras, quiero definir una oferta temporal, para incentivar ventas en fechas clave. (CU-11 · RF-08, RN-01, RN-05, P-10, P-11)

- **CA1.** Una oferta por volumen exige sus escalones, cada uno con una cantidad mínima (2 o más) y un precio por unidad: «Una oferta por volumen exige sus escalones con la cantidad mínima y el precio».
- **CA2.** Una oferta que coincide en fechas con otra del mismo producto se guarda y sustituye a la anterior (P-11). Dos ofertas que comparten un día se solapan; una que empieza el día siguiente, no.
- **CA3.** Un 2x1 (o un 3x2) en un producto que se vende por peso se rechaza: «El 2x1 solo se admite en productos por unidad».
- **RN-05.** Solo se admiten porcentaje (de 1 a 99), 2x1, 3x2 y volumen, con un periodo de vigencia cuyo fin no sea anterior al inicio.

Especificación completa: [`docs/HU-11-especificacion.md`](docs/HU-11-especificacion.md).

### HU-18 · Cobrar venta

Como cajero, quiero cobrar la venta, para finalizar la compra en el supermercado. (CU-17 · RF-09, RNF-06, P-12, P-25)

- **CA1.** Una venta de 18 € con tarjeta de fidelización pagada con 20 € en efectivo devuelve 2 € de cambio, se cierra, descuenta el stock y suma 18 puntos.
- **CA2.** Pagada con un cheque regalo de 20 €, el cheque se queda con 2 € y se suman 18 puntos.
- **CA3.** Un punto por euro realmente pagado, sin decimales (18,90 € suman 18); sin tarjeta de fidelización no se suma ninguno (RF-09, P-12).
- **CA4.** Con tarjeta bancaria, PuertoPagos solo recibe el importe y el identificador de operación; la venta guarda «autorizada» y la referencia, nunca datos de la tarjeta (RNF-06).
- **CA5.** Si el proveedor rechaza la tarjeta: «Pago con tarjeta rechazado», y la venta sigue abierta.
- **CA6.** No se admite el pago mixto (9 € con tarjeta y 9 € en efectivo): «No se admite el pago mixto».
- **CA7.** El efectivo entregado tiene que cubrir el total: con 17,99 € se rechaza («El importe entregado no cubre el total») y con 18 € se acepta con 0 € de cambio.
- **CA8.** Un cheque con 10 € no paga una venta de 18 €: «Saldo del cheque regalo insuficiente»; con 18 € sí.
- **CA9.** El ticket lleva el cajero, la base sin IVA, el IVA (21 %), el total, los descuentos y el medio de pago (P-25).

Especificación completa: [`docs/HU-18-especificacion.md`](docs/HU-18-especificacion.md).

### HU-09 · Controlar caducidades

Como reloj del sistema, quiero aplicar rebajas por caducidad inminente, para dar salida al producto. (CU-09 · RF-04, RF-05, RF-06, RN-01, P-05, P-06)

- **CA1.** Un lote a 3 días de caducar recibe el 30 %; con una oferta vigente del 20 %, solo se aplica el 30 %, el que más descuenta, sin acumularse (RN-01, P-05). A 4 días no recibe nada.
- **CA2.** Un lote que caduca hoy se retira de la venta y se anota como merma por caducidad (RF-06): su precio se rechaza con «Producto caducado: retirado de la venta».
- **CA3.** Un lote a 3 días de caducar con una oferta vigente del 40 % mantiene el 40 % y no se aplica el 30 % de caducidad.
- **CA4.** Un lote a 1 día de caducar recibe el 50 % (RF-05); si ya tenía el 30 %, pasa al 50 %. Repetir el control el mismo día no duplica descuentos ni mermas.

Especificación completa: [`docs/HU-09-especificacion.md`](docs/HU-09-especificacion.md).

### HU-20 · Realizar arqueo

Como cajero, quiero realizar el arqueo, para cuadrar la caja al final del turno. (CU-19 · RF-11, RN-10, RNF-10, P-18)

- **CA1.** Un descuadre de 8 € genera una incidencia que revisa el encargado: el arqueo queda como `INCIDENCE` y se deja un aviso al encargado.
- **CA2.** Un descuadre de 3 € se registra sin incidencia: el arqueo queda como `DISCREPANCY` y no se avisa a nadie.
- **RN-10.** El límite de revisión es de 5,00 € incluidos, falte o sobre dinero: 4,99 € no es incidencia y 5,00 € sí. Sin descuadre, el arqueo es `CORRECT` (CU-19, 5a).
- **CU-19.** Lo esperado es el efectivo cobrado menos el efectivo devuelto en esa caja desde su arqueo anterior.

Especificación completa: [`docs/HU-20-especificacion.md`](docs/HU-20-especificacion.md).


## 2. Endpoints

### `POST /refunds` · HU-19

Petición aceptada (CA1):

```http
POST /refunds
Content-Type: application/json

{ "ticket": "T-0001", "register": 1, "cashier": 7, "lines": [{ "product": "P-DET", "quantity": 1, "defective": false }] }
```

Respuesta: `201`

```json
{ "id": 1, "ticket": "T-0001", "register": 1, "cashier": 7, "dateTime": "2026-12-15T19:00:00",
  "lines": [{ "product": "P-DET", "quantity": 1, "amount": 4.5, "destination": "STOCK" }],
  "amount": 4.5, "method": "CARD", "pointsDeducted": 4 }
```

Petición rechazada (CA2):

```http
POST /refunds
Content-Type: application/json

{ "ticket": "T-0001", "register": 1, "cashier": 7, "lines": [{ "product": "P-FRE", "quantity": 1, "defective": false }] }
```

Respuesta: `400`

```json
{ "reason": "Los productos frescos sin defecto no admiten devolución" }
```

Otros rechazos: sin ticket (CA4) → `400` «El ticket es obligatorio para todos los clientes»; compra de hace más de 15 días → `400` «Han pasado más de 15 días desde la compra»; más unidades de las vendidas → `400` «No se puede devolver más de lo vendido»; ticket inexistente → `404` «No existe el ticket T-9999».

### `POST /offers` · HU-11

Petición aceptada (CA2: sustituye a la oferta de la leche que hay en los datos precargados):

```http
POST /offers
Content-Type: application/json

{ "product": "P-LEC", "type": "PERCENTAGE", "percentage": 20, "start": "2026-12-20", "end": "2026-12-31" }
```

Respuesta: `201`

```json
{ "product": "P-LEC", "type": "PERCENTAGE", "percentage": 20, "start": "2026-12-20", "end": "2026-12-31", "replaces": [1], "id": 2 }
```

Petición rechazada (CA3):

```http
POST /offers
Content-Type: application/json

{ "product": "P-TOM", "type": "2X1", "start": "2026-12-20", "end": "2026-12-31" }
```

Respuesta: `400`

```json
{ "reason": "El 2x1 solo se admite en productos por unidad" }
```

Otros rechazos: volumen sin escalones (CA1) → `400` «Una oferta por volumen exige sus escalones con la cantidad mínima y el precio»; tipo no permitido → `400` «Tipo de oferta no permitido: solo porcentaje, 2x1, 3x2 o volumen»; fin anterior al inicio → `400` «La fecha de fin no puede ser anterior a la de inicio»; producto inexistente → `404` «No existe el producto P-XXX».

### `POST /sales/:id/payment` · HU-18

Petición aceptada (CA1: la venta `T-0003` de 18 €, con 20 € en efectivo):

```http
POST /sales/T-0003/payment
Content-Type: application/json

{ "cashier": "C1", "payments": [{ "method": "cash", "amount": 20 }] }
```

Respuesta: `201`

```json
{ "saleId": "T-0003", "status": "CLOSED", "change": 2, "points": 18,
  "payment": { "status": "cobrada" }, "restock": [],
  "ticket": { "cashier": "C1", "base": 14.88, "vat": 3.12, "total": 18,
              "discounts": [{ "name": "Oferta detergente", "amount": 6 }], "paymentMethod": "efectivo" } }
```

Petición rechazada (CA7):

```http
POST /sales/T-0003/payment
Content-Type: application/json

{ "cashier": "C1", "payments": [{ "method": "cash", "amount": 10 }] }
```

Respuesta: `400`

```json
{ "reason": "El importe entregado no cubre el total" }
```

Medios de pago: `{ "method": "cash", "amount": 20 }`, `{ "method": "card" }` o `{ "method": "giftCheque", "code": "CH-1" }`. Otros rechazos: pago mixto (CA6) → `400` «No se admite el pago mixto»; cheque `CH-2` (CA8) → `409` «Saldo del cheque regalo insuficiente»; tarjeta rechazada (CA5) → `409` «Pago con tarjeta rechazado»; venta ya cobrada (`T-0001`) → `409` «La venta ya está cobrada»; faltan datos → `400` «Faltan datos del cobro o no son válidos»; venta inexistente → `404` «No existe la venta T-9999»; cheque inexistente → `404` «No existe el cheque regalo CH-9».


### `POST /caducidades/control-diario` y `GET /lotes/:id/precio` · HU-09

Control diario (con un lote `L1` que caduca el 15/12/2026, a 3 días: CA1):

```http
POST /caducidades/control-diario
Content-Type: application/json

{ "fecha": "2026-12-12" }
```

Respuesta: `200`

```json
{ "fecha": "2026-12-12", "descontados": [{ "id": "L1", "porcentaje": 30 }], "retirados": [] }
```

Precio de ese lote con una oferta vigente del 20 % (CA1: se aplica solo el 30 %):

```http
GET /lotes/L1/precio?oferta=20
```

Respuesta: `200`

```json
{ "id": "L1", "precioBase": 2, "descuento": 30, "origen": "caducidad", "precioFinal": 1.4 }
```

Petición rechazada (CA2: un lote retirado por caducidad):

```http
GET /lotes/L2/precio
```

Respuesta: `409`

```json
{ "reason": "Producto caducado: retirado de la venta" }
```

Otros rechazos: fecha mal escrita → `400` «Fecha no válida»; lote inexistente → `404` «No existe el lote»; oferta fuera de 0 a 100 → `400` «Porcentaje de oferta no válido».

### `POST /cash-counts` · HU-20

Petición aceptada (CA1: en la caja 2 hay 5,40 € en efectivo de la venta `T-0002` y se cuentan 13,40 €):

```http
POST /cash-counts
Content-Type: application/json

{ "register": 2, "cashier": 8, "counted": 13.4 }
```

Respuesta: `201`

```json
{ "id": 1, "register": 2, "cashier": 8, "dateTime": "2026-12-20T11:13:13.704Z", "expected": 5.4, "counted": 13.4, "discrepancy": 8, "status": "INCIDENCE" }
```

Con el backend recién arrancado y `"counted": 8.4` (CA2), el descuadre es de 3 € y la respuesta lleva `"status": "DISCREPANCY"`.

Petición rechazada:

```http
POST /cash-counts
Content-Type: application/json

{ "register": 9, "cashier": 8, "counted": 10 }
```

Respuesta: `400`

```json
{ "reason": "No existe la caja 9" }
```

Otros rechazos: faltan datos o importe negativo → `400` «Faltan datos del arqueo o no son válidos»; cajero inexistente → `400` «No existe el empleado 99».

## 3. Construir y probar

Requisitos: Node.js 22, que trae npm (<https://nodejs.org/en/download>), y Git.

| Paso | Orden |
|---|---|
| Instalar las dependencias | `npm install` |
| Ejecutar todas las pruebas (unitarias y HTTP) | `npm test` |
| Arrancar el backend | `npm start` · http://localhost:3000 |

Estructura del código:

| Carpeta | Capa | Apartado del SDD |
|---|---|---|
| `src/http/` | Rutas de Express: reciben la petición, llaman al servicio y responden | 5.3 |
| `src/services/` | Reglas de negocio de cada historia | 2.4 |
| `src/domain/` | Clases del dominio y sus estados | 2.2 |
| `src/repositories/` | Datos en memoria (`InMemoryRepository`) | 3 |
| `data/preloaded.json` | Datos con los que arranca el backend | 3 |
| `test/unit/` · `test/http/` | Pruebas con Jest y con Supertest | — |

## 4. Pruebas

| Prueba | Tipo | Criterio que comprueba |
|---|---|---|
| `HU-19 RN-04 · cuenta los días de calendario desde la compra` | Unitaria | HU-19 RN-04 |
| `HU-19 P-17 · un fresco sin defecto no se puede devolver` | Unitaria | HU-19 P-17 |
| `HU-19 P-17 · un fresco con defecto sí se puede devolver` | Unitaria | HU-19 P-17 |
| `HU-19 P-17 · un producto no fresco se puede devolver sin defecto` | Unitaria | HU-19 P-17 |
| `HU-19 CU-18 · el importe se calcula según lo pagado en la línea` | Unitaria | HU-19 CU-18 |
| `HU-19 · suma las unidades ya devueltas de un producto de un ticket` | Unitaria | HU-19 |
| `HU-19 CA1 · en plazo, reembolsa con el mismo medio de pago` | Unitaria | HU-19 CA1 |
| `HU-19 CA1 · guarda la devolución en el repositorio de ventas` | Unitaria | HU-19 CA1 |
| `HU-19 CA1 · el producto sin defecto vuelve al stock` | Unitaria | HU-19 CA1 |
| `HU-19 CA2 · rechaza un producto fresco sin defecto` | Unitaria | HU-19 CA2 |
| `HU-19 CA3 · acepta un fresco con defecto comprado hace 3 días y lo pasa a merma` | Unitaria | HU-19 CA3 |
| `HU-19 CA4 · rechaza a un cliente con tarjeta que no trae el ticket` | Unitaria | HU-19 CA4 |
| `HU-19 RN-04 · acepta una compra de hace 15 días` | Unitaria | HU-19 RN-04 |
| `HU-19 RN-04 · rechaza una compra de hace 16 días` | Unitaria | HU-19 RN-04 |
| `HU-19 P-17 · con tarjeta de fidelización quita los puntos ganados` | Unitaria | HU-19 P-17 |
| `HU-19 P-17 · sin tarjeta de fidelización no quita puntos` | Unitaria | HU-19 P-17 |
| `HU-19 · rechaza con 404 un ticket que no existe` | Unitaria | HU-19 |
| `HU-19 · rechaza devolver más de lo vendido, contando lo ya devuelto` | Unitaria | HU-19 |
| `HU-19 · rechaza una devolución sin líneas` | Unitaria | HU-19 |
| `HU-19 · rechaza una caja que no existe` | Unitaria | HU-19 |
| `HU-19 · rechaza un empleado que no existe` | Unitaria | HU-19 |
| `HU-19 CA1 · responde 201 y reembolsa con el mismo medio de pago` | HTTP | HU-19 CA1 |
| `HU-19 CA1 · una venta en efectivo se reembolsa en efectivo` | HTTP | HU-19 CA1 |
| `HU-19 CA1 · con tarjeta de fidelización se quitan los puntos ganados (P-17)` | HTTP | HU-19 CA1 |
| `HU-19 CA2 · responde 400 a un producto fresco sin defecto` | HTTP | HU-19 CA2 |
| `HU-19 CA3 · responde 201 a un fresco con defecto comprado hace 3 días` | HTTP | HU-19 CA3 |
| `HU-19 CA4 · responde 400 a un cliente con tarjeta que no trae el ticket` | HTTP | HU-19 CA4 |
| `HU-19 RN-04 · responde 201 a una compra de hace 15 días` | HTTP | HU-19 RN-04 |
| `HU-19 RN-04 · responde 400 a una compra de hace 16 días` | HTTP | HU-19 RN-04 |
| `HU-19 · responde 404 a un ticket que no existe` | HTTP | HU-19 |
| `HU-19 · responde 400 si se devuelve más de lo vendido` | HTTP | HU-19 |
| `HU-19 · cuenta lo ya devuelto antes del mismo ticket` | HTTP | HU-19 |
| `HU-19 · responde 400 a una petición sin cuerpo` | HTTP | HU-19 |
| `HU-19 · responde 400 a una devolución sin líneas` | HTTP | HU-19 |
| `HU-19 · responde 400 a una devolución sin caja` | HTTP | HU-19 |
| `HU-19 · responde 400 a una caja que no existe` | HTTP | HU-19 |
| `HU-19 · responde 400 a un empleado que no existe` | HTTP | HU-19 |
| `HU-19 · responde 400 a un producto que no está en el ticket` | HTTP | HU-19 |
| `HU-11 RN-05 · está vigente el primer y el último día de su periodo` | Unitaria | HU-11 RN-05 |
| `HU-11 RN-05 · no está vigente el día después de su fin` | Unitaria | HU-11 RN-05 |
| `HU-11 CA2 · dos ofertas del mismo producto que comparten un día se solapan` | Unitaria | HU-11 CA2 |
| `HU-11 CA2 · una oferta que empieza el día después de que acabe otra no se solapa` | Unitaria | HU-11 CA2 |
| `HU-11 CA2 · ofertas de productos distintos nunca se solapan` | Unitaria | HU-11 CA2 |
| `HU-11 RN-05 · un porcentaje de … es válido` | Unitaria | HU-11 RN-05 |
| `HU-11 RN-05 · un porcentaje de … no es válido` | Unitaria | HU-11 RN-05 |
| `HU-11 CA3 · un 2x1 en un producto por unidad es válido` | Unitaria | HU-11 CA3 |
| `HU-11 CA3 · un 2x1 en un producto por peso no es válido` | Unitaria | HU-11 CA3 |
| `HU-11 CA3 · un 3x2 en un producto por peso tampoco es válido` | Unitaria | HU-11 CA3 |
| `HU-11 CA1 · unos escalones con cantidad mínima y precio son válidos` | Unitaria | HU-11 CA1 |
| `HU-11 CA2 · al guardar, quita las ofertas que se solapan y anota a cuáles sustituye` | Unitaria | HU-11 CA2 |
| `HU-11 CA1 · guarda una oferta por volumen con sus escalones` | Unitaria | HU-11 CA1 |
| `HU-11 CA1 · rechaza una oferta por volumen sin escalones` | Unitaria | HU-11 CA1 |
| `HU-11 CA2 · la nueva oferta que coincide en fechas sustituye a la anterior (P-11)` | Unitaria | HU-11 CA2 |
| `HU-11 CA2 · una oferta de otro producto en las mismas fechas no sustituye a nada` | Unitaria | HU-11 CA2 |
| `HU-11 CA3 · rechaza un 2x1 en un producto que se vende por peso` | Unitaria | HU-11 CA3 |
| `HU-11 CA3 · acepta un 2x1 en un producto que se vende por unidad` | Unitaria | HU-11 CA3 |
| `HU-11 CU-11 3a · acepta una oferta que empieza y acaba el mismo día` | Unitaria | HU-11 CU-11 3a |
| `HU-11 CU-11 3a · rechaza una oferta que acaba el día antes de empezar` | Unitaria | HU-11 CU-11 3a |
| `HU-11 RN-05 · rechaza un tipo de oferta no permitido` | Unitaria | HU-11 RN-05 |
| `HU-11 · rechaza con 404 un producto que no existe` | Unitaria | HU-11 |
| `HU-11 RN-05 · responde 201 con la oferta del 20 % creada` | HTTP | HU-11 RN-05 |
| `HU-11 CA1 · responde 201 a una oferta por volumen con sus escalones` | HTTP | HU-11 CA1 |
| `HU-11 CA2 · responde 201 y sustituye a la oferta que coincide en fechas (P-11)` | HTTP | HU-11 CA2 |
| `HU-11 CA2 · responde 201 sin sustituir nada si empieza el día después de que acabe la otra` | HTTP | HU-11 CA2 |
| `HU-11 CA3 · responde 201 a un 2x1 en un producto por unidad` | HTTP | HU-11 CA3 |
| `HU-11 CA1 · responde 400 a una oferta por volumen sin escalones` | HTTP | HU-11 CA1 |
| `HU-11 CA3 · responde 400 a un 2x1 en un producto que se vende por peso` | HTTP | HU-11 CA3 |
| `HU-11 RN-05 · responde 400 a un porcentaje de 100` | HTTP | HU-11 RN-05 |
| `HU-11 RN-05 · responde 400 a un tipo de oferta no permitido` | HTTP | HU-11 RN-05 |
| `HU-11 CU-11 3a · responde 400 si la fecha de fin es anterior a la de inicio` | HTTP | HU-11 CU-11 3a |
| `HU-11 · responde 404 a un producto que no existe` | HTTP | HU-11 |
| `HU-11 · responde 400 a una petición sin cuerpo` | HTTP | HU-11 |
| `HU-18 CA3 · 24 € pagados suman 24 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · 18 € pagados suman 18 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · 18.9 € pagados suman 18 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · 18.99 € pagados suman 18 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · 0.99 € pagados suman 0 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · 0 € pagados suman 0 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA1 · cobra en efectivo: cambio 2 € y 18 puntos sobre lo pagado` | Unitaria | HU-18 CA1 |
| `HU-18 CA2 · cobra con cheque regalo: saldo 2 € y 18 puntos` | Unitaria | HU-18 CA2 |
| `HU-18 CA3 · sin tarjeta de fidelización no suma ningún punto` | Unitaria | HU-18 CA3 |
| `HU-18 CA9 · el ticket lleva cajero, base, IVA, total, descuentos y medio de pago` | Unitaria | HU-18 CA9 |
| `HU-18 CA5 · tarjeta rechazada: venta abierta, sin descontar stock ni sumar puntos` | Unitaria | HU-18 CA5 |
| `HU-18 CA6 · rechaza el pago mixto (9 € con tarjeta y 9 € en efectivo)` | Unitaria | HU-18 CA6 |
| `HU-18 CA8 · rechaza un cheque con saldo 10 € para una venta de 18 €` | Unitaria | HU-18 CA8 |
| `HU-18 CA3 · venta con tarjeta (tarjeta "T1"), total 18 €: suma 18 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · venta con tarjeta y decimales (tarjeta "T1"), total 18.9 €: suma 18 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · venta con tarjeta y menos de 1 € (tarjeta "T1"), total 0.9 €: suma 0 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA3 · venta sin tarjeta (tarjeta null), total 18.9 €: suma 0 puntos` | Unitaria | HU-18 CA3 |
| `HU-18 CA7 · efectivo entregado 10 €: aceptado = false` | Unitaria | HU-18 CA7 |
| `HU-18 CA7 · efectivo entregado 17.99 €: aceptado = false` | Unitaria | HU-18 CA7 |
| `HU-18 CA7 · efectivo entregado 18 €: aceptado = true` | Unitaria | HU-18 CA7 |
| `HU-18 CA7 · efectivo entregado 20 €: aceptado = true` | Unitaria | HU-18 CA7 |
| `HU-18 CA8 · cheque con saldo 10 €: aceptado = false` | Unitaria | HU-18 CA8 |
| `HU-18 CA8 · cheque con saldo 18 €: aceptado = true` | Unitaria | HU-18 CA8 |
| `HU-18 CA8 · cheque con saldo 20 €: aceptado = true` | Unitaria | HU-18 CA8 |
| `HU-18 · rechaza un cobro sin cajero` | Unitaria | HU-18 |
| `HU-18 · rechaza un cobro sin medios de pago` | Unitaria | HU-18 |
| `HU-18 · rechaza un cobro con un medio de pago desconocido` | Unitaria | HU-18 |
| `HU-18 · rechaza un cobro con el efectivo en texto` | Unitaria | HU-18 |
| `HU-18 · rechaza un cobro con un efectivo negativo` | Unitaria | HU-18 |
| `HU-18 · rechaza una venta que no existe` | Unitaria | HU-18 |
| `HU-18 · rechaza una venta que ya está cobrada` | Unitaria | HU-18 |
| `HU-18 · rechaza un cheque regalo que no existe` | Unitaria | HU-18 |
| `HU-18 CA4 · PuertoPagos recibe solo el importe y el identificador de operación` | Unitaria | HU-18 CA4 |
| `HU-18 CA4 · la venta guarda «autorizada» y la referencia, sin datos de tarjeta` | Unitaria | HU-18 CA4 |
| `HU-18 · el efectivo y el cheque no llaman a PuertoPagos` | Unitaria | HU-18 |
| `HU-18 CA1 · responde 201 con el cambio y los puntos` | HTTP | HU-18 CA1 |
| `HU-18 CA2 · responde 201 al cobro con cheque regalo` | HTTP | HU-18 CA2 |
| `HU-18 CA3 · responde 201 sin puntos si la venta no tiene tarjeta` | HTTP | HU-18 CA3 |
| `HU-18 CA4 · responde 201 al cobro con tarjeta, sin datos de tarjeta en la respuesta` | HTTP | HU-18 CA4 |
| `HU-18 CA9 · responde 201 con el ticket completo` | HTTP | HU-18 CA9 |
| `HU-18 CA5 · responde 409 si el proveedor rechaza la tarjeta` | HTTP | HU-18 CA5 |
| `HU-18 CA6 · responde 400 al pago mixto` | HTTP | HU-18 CA6 |
| `HU-18 CA7 · efectivo entregado 10 €: responde 400` | HTTP | HU-18 CA7 |
| `HU-18 CA7 · efectivo entregado 17.99 €: responde 400` | HTTP | HU-18 CA7 |
| `HU-18 CA7 · efectivo entregado 18 €: responde 201` | HTTP | HU-18 CA7 |
| `HU-18 CA7 · efectivo entregado 20 €: responde 201` | HTTP | HU-18 CA7 |
| `HU-18 CA8 · responde 409 si el saldo del cheque no llega` | HTTP | HU-18 CA8 |
| `HU-18 · responde 409 al cobrar una venta que ya está cobrada` | HTTP | HU-18 |
| `HU-18 · responde 400 a una petición sin cuerpo` | HTTP | HU-18 |
| `HU-18 · responde 400 a un cuerpo que no es JSON` | HTTP | HU-18 |
| `HU-18 · responde 404 a una venta que no existe` | HTTP | HU-18 |
| `HU-09 CA1 con 4 días para caducar no se aplica descuento` | Unitaria | HU-09 CA1 |
| `HU-09 CA1 con 3 días para caducar se aplica el 30 %` | Unitaria | HU-09 CA1 |
| `HU-09 CA1 con 2 días para caducar se aplica el 30 %` | Unitaria | HU-09 CA1 |
| `HU-09 CA4 con 1 día para caducar se aplica el 50 %` | Unitaria | HU-09 CA4 |
| `HU-09 CA2 con 0 días para caducar el lote se retira` | Unitaria | HU-09 CA2 |
| `HU-09 CA2 con -1 días para caducar el lote se retira` | Unitaria | HU-09 CA2 |
| `HU-09 RN-16 si hoy es 2026-12-11 faltan 4 días para caducar` | Unitaria | HU-09 RF-04 a RF-06 (días para caducar) |
| `HU-09 RN-16 si hoy es 2026-12-12 faltan 3 días para caducar` | Unitaria | HU-09 RF-04 a RF-06 (días para caducar) |
| `HU-09 RN-16 si hoy es 2026-12-14 faltan 1 días para caducar` | Unitaria | HU-09 RF-04 a RF-06 (días para caducar) |
| `HU-09 RN-16 si hoy es 2026-12-15 faltan 0 días para caducar` | Unitaria | HU-09 RF-04 a RF-06 (días para caducar) |
| `HU-09 RN-16 si hoy es 2026-12-16 faltan -1 días para caducar` | Unitaria | HU-09 RF-04 a RF-06 (días para caducar) |
| `HU-09 CA2 el lote sabe que caduca hoy` | Unitaria | HU-09 CA2 |
| `HU-09 CA2 el día anterior el lote todavía no caduca` | Unitaria | HU-09 CA2 |
| `HU-09 CA1 aplicar el 30 % dos veces no repite el descuento` | Unitaria | HU-09 CA1 |
| `HU-09 CA4 un lote con el 30 % pasa al 50 %` | Unitaria | HU-09 CA4 |
| `HU-09 CA2 un lote retirado queda marcado como retirado` | Unitaria | HU-09 CA2 |
| `HU-09 con una fecha mal escrita se rechaza` | Unitaria | HU-09 |
| `HU-09 CA1 con el 30 % de caducidad y una oferta del 20 % solo se aplica el 30 %` | Unitaria | HU-09 CA1 |
| `HU-09 CA3 con una oferta del 40 % se mantiene el 40 % y no se aplica el 30 %` | Unitaria | HU-09 CA3 |
| `HU-09 CA3 con el 50 % de caducidad y una oferta del 40 % se aplica el 50 %` | Unitaria | HU-09 CA3 |
| `HU-09 sin oferta ni descuento por caducidad se cobra el precio normal` | Unitaria | HU-09 |
| `HU-09 CA2 un lote retirado no se puede vender` | Unitaria | HU-09 CA2 |
| `HU-09 una oferta del -5 % se rechaza` | Unitaria | HU-09 |
| `HU-09 una oferta del 120 % se rechaza` | Unitaria | HU-09 |
| `HU-09 CA2 un lote caducado se anota como merma por caducidad` | Unitaria | HU-09 CA2 |
| `HU-09 una merma con una causa que no existe se rechaza` | Unitaria | HU-09 |
| `HU-09 una merma con cantidad 0 se rechaza` | Unitaria | HU-09 |
| `HU-09 una merma con cantidad -3 se rechaza` | Unitaria | HU-09 |
| `HU-09 CA1 un lote a 3 días de caducar recibe el 30 %` | Unitaria | HU-09 CA1 |
| `HU-09 CA4 un lote a 1 día de caducar recibe el 50 %` | Unitaria | HU-09 CA4 |
| `HU-09 CA2 un lote que caduca hoy se retira y se anota como merma` | Unitaria | HU-09 CA2 |
| `HU-09 CA1 un lote a 4 días de caducar no cambia` | Unitaria | HU-09 CA1 |
| `HU-09 ejecutar el control dos veces el mismo día no repite descuentos ni mermas` | Unitaria | HU-09 |
| `HU-09 CA4 un lote que ya tenía el 30 % pasa al 50 % al quedar 1 día` | Unitaria | HU-09 CA4 |
| `HU-09 CA1 sin fecha, el control usa el día que marca el reloj` | Unitaria | HU-09 CA1 |
| `HU-09 con la fecha "ayer" el control se rechaza` | Unitaria | HU-09 |
| `HU-09 con la fecha "12/12/2026" el control se rechaza` | Unitaria | HU-09 |
| `HU-09 CA1 el precio de un lote con el 30 % y una oferta del 20 % lleva el 30 %` | Unitaria | HU-09 CA1 |
| `HU-09 CA3 el precio de un lote con el 30 % y una oferta del 40 % lleva el 40 %` | Unitaria | HU-09 CA3 |
| `HU-09 CA2 el precio de un lote retirado se rechaza` | Unitaria | HU-09 CA2 |
| `HU-09 el precio de un lote que no existe se rechaza` | Unitaria | HU-09 |
| `HU-09 una oferta del -5 % se rechaza` | Unitaria | HU-09 |
| `HU-09 una oferta del 150 % se rechaza` | Unitaria | HU-09 |
| `HU-09 una oferta del NaN % se rechaza` | Unitaria | HU-09 |
| `HU-09 CA1 un lote a 3 días de caducar recibe el 30 %` | HTTP | HU-09 CA1 |
| `HU-09 CA4 un lote a 1 día de caducar recibe el 50 %` | HTTP | HU-09 CA4 |
| `HU-09 CA2 un lote que caduca hoy se retira y se anota como merma` | HTTP | HU-09 CA2 |
| `HU-09 con una fecha mal escrita responde 400` | HTTP | HU-09 |
| `HU-09 CA1 con el 30 % de caducidad y una oferta del 20 % se aplica solo el 30 %` | HTTP | HU-09 CA1 |
| `HU-09 CA3 con una oferta del 40 % se mantiene el 40 %` | HTTP | HU-09 CA3 |
| `HU-09 CA2 un lote retirado responde 409` | HTTP | HU-09 CA2 |
| `HU-09 un lote que no existe responde 404` | HTTP | HU-09 |
| `HU-09 una oferta fuera de rango responde 400` | HTTP | HU-09 |
| `HU-20 RN-10 · esperado 150 y contado 150: descuadre 0, estado CORRECT` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · esperado 150 y contado 147: descuadre -3, estado DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · esperado 150 y contado 153: descuadre 3, estado DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · esperado 150 y contado 142: descuadre -8, estado INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · esperado 150 y contado 158: descuadre 8, estado INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · el límite de revisión es de 5 €` | Unitaria | HU-20 RN-10 |
| `HU-20 · el descuadre se redondea a céntimos` | Unitaria | HU-20 |
| `HU-20 CA1 · con un descuadre de 8 € genera una incidencia para el encargado` | Unitaria | HU-20 CA1 |
| `HU-20 CA2 · con un descuadre de 3 € lo registra sin generar incidencia` | Unitaria | HU-20 CA2 |
| `HU-20 CU-19 5a · sin descuadre se registra como correcto` | Unitaria | HU-20 CU-19 5a |
| `HU-20 CU-19 · registra el arqueo con la caja, el cajero, la fecha y los importes (RNF-10)` | Unitaria | HU-20 CU-19 |
| `HU-20 CU-19 · el importe esperado es el efectivo cobrado menos el devuelto en esa caja` | Unitaria | HU-20 CU-19 |
| `HU-20 CU-19 · solo cuenta lo cobrado desde el arqueo anterior de la caja (el turno)` | Unitaria | HU-20 CU-19 |
| `HU-20 CU-19 · una caja sin movimientos espera 0 €` | Unitaria | HU-20 CU-19 |
| `HU-20 RN-10 · partición «sin descuadre» (contado 150 €): CORRECT` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · partición «falta menos de 5 €» (contado 148 €): DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · partición «sobra menos de 5 €» (contado 152 €): DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · partición «falta 5 € o más» (contado 120 €): INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · partición «sobra 5 € o más» (contado 180 €): INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 145.01 €: descuadre -4.99 €, DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 145 €: descuadre -5 €, INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 144.99 €: descuadre -5.01 €, INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 154.99 €: descuadre 4.99 €, DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 155 €: descuadre 5 €, INCIDENCE` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 149.99 €: descuadre -0.01 €, DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 RN-10 · contado 150.01 €: descuadre 0.01 €, DISCREPANCY` | Unitaria | HU-20 RN-10 |
| `HU-20 · rechaza una solicitud sin datos` | Unitaria | HU-20 |
| `HU-20 · rechaza una solicitud sin importe contado` | Unitaria | HU-20 |
| `HU-20 · rechaza una solicitud con importe contado negativo` | Unitaria | HU-20 |
| `HU-20 · rechaza una solicitud con importe contado como texto` | Unitaria | HU-20 |
| `HU-20 · rechaza una solicitud con importe contado no finito` | Unitaria | HU-20 |
| `HU-20 · rechaza una solicitud con una caja que no es un número entero` | Unitaria | HU-20 |
| `HU-20 · rechaza una solicitud sin cajero` | Unitaria | HU-20 |
| `HU-20 · rechaza una caja que no existe con 400` | Unitaria | HU-20 |
| `HU-20 · rechaza un cajero que no existe con 400` | Unitaria | HU-20 |
| `HU-20 · funciona sin argumento (sin datos)` | Unitaria | HU-20 |
| `HU-20 CA1 · mock: avisa una vez al encargado con la caja y el descuadre` | Unitaria | HU-20 CA1 |
| `HU-20 CA2 · mock: con un descuadre de 3 € no avisa a nadie` | Unitaria | HU-20 CA2 |
| `HU-20 · mock: si la solicitud se rechaza, no avisa a nadie` | Unitaria | HU-20 |
| `HU-20 CA1 · fake: el aviso queda pendiente para el encargado` | Unitaria | HU-20 CA1 |
| `HU-20 CA1 · responde 201 con el arqueo marcado como incidencia (descuadre de 8 €)` | HTTP | HU-20 CA1 |
| `HU-20 CA2 · responde 201 sin incidencia con un descuadre de 3 €` | HTTP | HU-20 CA2 |
| `HU-20 CU-19 5a · responde 201 con el arqueo correcto si no hay descuadre` | HTTP | HU-20 CU-19 5a |
| `HU-20 RN-10 · responde 201 con incidencia justo en el límite de 5 €` | HTTP | HU-20 RN-10 |
| `HU-20 · responde 400 a una petición sin cuerpo` | HTTP | HU-20 |
| `HU-20 · responde 400 a un importe contado negativo` | HTTP | HU-20 |
| `HU-20 · responde 400 a una caja que no existe` | HTTP | HU-20 |
| `HU-20 · responde 400 a un cajero que no existe` | HTTP | HU-20 |

## 5. Evidencias de CI
Ejecuciones de «Construir y probar» de cada historia en GitHub Actions.

**HU-09 · Controlar caducidades (Francisco)**

- Ejecución correcta (pull request #26): https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/50116020840
- Ejecución roja (push en `feature/HU-09`, antes de abrir la pull request): https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49278809250
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/50115664779

**HU-11 · Definir oferta temporal (José Ángel)**

- Ejecución correcta (pull request #23): https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49635707955
- Ejecución roja (push de las pruebas antes que el código en `feature/HU-11`): https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49633313240
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49635059920

**HU-18 · Cobrar venta (Anwar)**

- Ejecución correcta: https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49885826869
- Ejecución roja que impidió fusionar: https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49883178403 · https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49885330288
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49885809673

**HU-19 · Registrar devolución (Néstor)**

- Ejecución correcta (pull request #8): https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/49625260605

**HU-20 · Realizar arqueo (Álvaro)**

- Ejecución correcta (pull request #27): https://github.com/Ingenieria-de-Software-Merida/equipo-03-supermercado-la-plaza-repository/actions/runs/50352104292

## 6. Datos precargados

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `products` | 3 productos: detergente (`P-DET`), fresas, que son fresco (`P-FRE`), y leche (`P-LEC`) | HU-19 |
| `registers` | Cajas 1 y 2 | HU-19 |
| `employees` | Cajeros 7 (Lucía) y 8 (Andrés) | HU-19 |
| `sales` | `T-0001` (14/12/2026, caja 1, con tarjeta de fidelización, pagada con tarjeta), para probar CA1 a CA3; `T-0002` (01/11/2026), fuera de plazo, para probar RN-04 | HU-19 |
| `refunds` · `cashCounts` | Vacías al arrancar: las llenan las devoluciones y los arqueos | HU-19 |
| `products` (`soldBy`) | Cada producto dice si se vende por unidad (`UNIT`) o por peso (`WEIGHT`); el tomate pera (`P-TOM`) va por peso, para probar CA3 | HU-11 |
| `offers` | Una oferta del 10 % en la leche (`P-LEC`) del 14 al 27/12/2026, para probar CA2 (una nueva que coincida en fechas la sustituye) | HU-11 |
| `sales` (`T-0003`) | Venta abierta de 24 € que se queda en 18 € con la oferta del detergente, con la tarjeta `TF-07`: con 20 € en efectivo se cobra (CA1) y con 10 € se rechaza (CA7). `T-0001` y `T-0002`, ya cobradas, dan «La venta ya está cobrada» | HU-18 |
| `customers` | La tarjeta de fidelización `TF-07`, con 0 puntos: suma 18 al cobrar `T-0003` (CA3) | HU-18 |
| `giftCheques` | `CH-1` con 20 € (paga `T-0003`, CA2) y `CH-2` con 10 € (no llega, CA8) | HU-18 |
| `lotes` · `mermas` | Vacías al arrancar: los lotes se crean en las pruebas de la HU-09 (por ejemplo, `L1` a 3 días de caducar) | HU-09 |
| `registers` · `employees` · `sales` · `refunds` | La caja 2 tiene 5,40 € en efectivo de la venta `T-0002` (cajero 8): contando 13,40 € hay una incidencia de 8 € (CA1) y contando 8,40 €, un descuadre de 3 € (CA2) | HU-20 |
| `cashCounts` | Vacía al arrancar: cada arqueo marca el inicio del turno siguiente de su caja | HU-20 |
