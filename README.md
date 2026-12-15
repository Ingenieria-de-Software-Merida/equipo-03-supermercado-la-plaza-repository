# <Nombre del proyecto> · MVP

<Una frase: qué sistema es y qué parte se ha construido en este MVP.>

Equipo o estudiante: <nombres> · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

> **Plantilla.** Los apartados A a D explican qué trae la plantilla, qué se hace el primer día y el tutorial. El tutorial no es parte de vuestro trabajo: se borra antes de la v1.0.0, y con él este recuadro y los apartados A a D. Los apartados 1 a 6 son vuestro README: sustituid cada texto entre `< >` y no dejéis ninguno vacío.

## A. Qué trae la plantilla

Un backend en Node.js 22 y Express, con los datos en memoria. Las pruebas unitarias (Jest) y HTTP (Supertest) se ejecutan con una sola orden: `npm test`.

| Fichero | Qué es |
|---|---|
| `src/app.js` | `createApp(dependencies)`: monta las rutas de cada historia sin abrir ningún puerto, y convierte un `BusinessRuleError` en su código y `{ "reason": "…" }` |
| `src/server.js` · `data/preloaded.json` | Arranca el backend con los datos precargados: `npm start`, puerto 3000 |
| `src/repositories/InMemoryRepository.js` | Repositorio en un `Map`: `save`, `findById`, `findAll(condición)` y `delete` |
| `src/domain/BusinessRuleError.js` | Error con el código HTTP y el texto del criterio |
| `src/clock.js` | `systemClock`, la hora real, y `fixedClock(fecha)`, una hora fija para las pruebas |
| `test/unit/skeleton.test.js` · `test/http/app.test.js` | Las 7 pruebas del esqueleto |
| `.github/workflows/ci.yml` | Solo comentarios: la integración continua la escribís vosotros (apartado B) |
| `.github/ISSUE_TEMPLATE/` · `.github/pull_request_template.md` | Plantillas de las tarjetas (historia y tarea) y de la pull request |

El resto es el **tutorial**: la HU-12 · Reservar sala de ATENEA, con una clase por cada pieza del SDD y una prueba de cada tipo.

| Fichero | En el SDD | Qué hace |
|---|---|---|
| `src/domain/Interval.js` | Intervalo | Franja [inicio, fin); `overlaps` dice si se solapa con otra (RN-07) |
| `src/domain/RoomBooking.js` | Reserva de sala | Nace «pendiente de llegada» (`PENDING_ARRIVAL`) |
| `src/services/GeneralBookingPolicy.js` | PoliticaGeneral (Strategy) | Datos completos, 1 o 2 horas, 7 días de antelación como máximo, de 3 personas a la capacidad de la sala → `400` |
| `src/repositories/RoomBookingRepository.js` | RepositorioReservas (ADR-02) | Solape y máximo de 2 reservas activas por usuario, comprobados al registrar → `409` |
| `src/services/InMemoryNoticeService.js` | ServicioAvisos | Implementación falsa del aviso al usuario |
| `src/services/RoomBookingService.js` | ServicioReservas | Coordina la política, el repositorio y el aviso |
| `src/http/roomBookingRoutes.js` | Módulo Salas | `POST /room-bookings` → `201` con la reserva |
| `test/unit/HU-12-book-room.test.js` | — | 30 pruebas en seis bloques: una clase del dominio, un criterio una prueba, particiones de equivalencia, valores límite, entradas inválidas y dobles de prueba (mock y fake) |
| `test/http/HU-12-book-room.test.js` | — | 9 pruebas HTTP: el código de estado y el cuerpo de cada criterio |

Criterios de la HU-12 (SRS v1.2): **CA1** la sala 3 (6 plazas), libre de 10:00 a 12:00, se reserva de 10:00 a 12:00 para 5 personas. **CA2** con la sala reservada de 10:00 a 11:00, de 10:00 a 12:00 se rechaza y de 11:00 a 12:00 se acepta. **CA3** una franja de 3 horas no se permite. **CA4** con 2 reservas activas, otra se rechaza con «Máximo de 2 reservas activas». **CA5** 2 personas, o más de 7 días de antelación, no se permiten.

## B. El primer día

1. **Invitación e instalación (cada miembro).** Aceptad la invitación a la organización `<organización>` que llega a vuestro correo `@alumnos.unex.es` (o en `https://github.com/orgs/<organización>/invitation`). Instalad Node.js 22, que trae npm (<https://nodejs.org/en/download>, eligiendo la v22), y Git (<https://git-scm.com/downloads>). En una terminal nueva, comprobad `node --version` (v22), `npm --version` y `git --version`.
2. **Repositorio.** En `https://github.com/<organización>/plantilla-mvp`, **Use this template → Create a new repository**: Owner `<organización>`, nombre `equipo-XX-nombre-del-proyecto` en minúsculas, con guiones y sin tildes (en global, `global-biblioteca-universitaria-atenea`), **Private**. Después, **Settings → Collaborators and teams → Add teams**: vuestro equipo, con rol **Write**.
3. **Integración continua.** Abrid `.github/workflows/ci.yml` con el lápiz, escribid el YAML debajo de cada comentario sin borrarlos y guardad con **Commit changes** en `main`: es el único commit sin pull request. En **Actions**, el trabajo **Construir y probar** muestra sus cinco pasos: los cuatro primeros en verde y el de las pruebas **en rojo, con 4 pruebas que fallan**. Es lo esperado: son las del tutorial (apartado C).
4. **Proteger `main`.** **Settings → Rules → Rulesets → New branch ruleset**: nombre `Proteger main`, **Active**, sin nadie en Bypass list, **Add target → Include default branch**. Reglas: Restrict deletions, Block force pushes, **Require a pull request before merging** con 1 aprobación y **Require status checks to pass** con `Construir y probar`. Comprobad que el lápiz de `README.md` ya no deja guardar en `main`.
5. **El tutorial** (apartado C): vuestra primera pull request.
6. **Tablero.** En la organización, **Projects → New project → Board**, con el nombre `MVP · <repositorio>`. En **Manage access**, vuestro equipo con **Write**, y en el repositorio, **Projects → Link a project**.
   - Columnas (campo Status): Product Backlog, Sprint Backlog, En curso, En revisión y Hecho.
   - Campos: Prioridad (Must, Should, Could, Won't), Puesto (número), Sprint (iteración semanal desde el 5/12), Inicio, Fin y SDD (texto).
   - Vistas: «Tablero» y «Product Backlog» (tabla con `label:historia`, ordenada por Puesto).
   - Workflows: Item added to project → Product Backlog; Auto-add to project con `is:issue`; Item closed → Hecho; Auto-close issue.
   - Etiquetas del repositorio: `historia`, `tarea`, `tarea común` y `MVP`.
7. **Product Backlog.** Una tarjeta por historia (plantilla **Historia de usuario**) con Prioridad y Puesto; las del MVP, con la etiqueta `MVP` y su responsable. Las tareas (plantilla **Tarea del sprint**, título `[HU-xx] …`) son sub-issues de su historia, con Sprint, Inicio, Fin y SDD. Las tareas comunes llevan la etiqueta `tarea común`.

Después, cada cambio sigue el mismo camino: rama `feature/HU-xx-…`, primero el commit de la prueba (en rojo) y después el del código (en verde), pull request con `Closes #n`, y fusión con la CI en verde y la aprobación de otra persona. Una vez, con vuestro código, una pull request en rojo que GitHub no deja fusionar y su corrección: sus enlaces van en el apartado 5.

Lo que añadís vosotros va en `docs/`: la especificación de cada historia en `docs/HU-xx-especificacion.md` (historia, criterios con sus valores, reglas, apartados del SDD y endpoints), los diagramas del SDD en `docs/modelos/` y las capturas de la vista «Tablero» en `docs/tablero/`: `01-product-backlog.png` (4/12), `02-inicio-sprint-1.png` (6/12), `03-inicio-sprint-2.png` (12/12) y `04-v1.0.0.png` (20/12).

## C. Tutorial: de rojo a verde

La plantilla trae una línea mal a propósito. Cada miembro clona el repositorio y ejecuta las pruebas:

```text
git config --global user.name "Nombre Apellido"
git config --global user.email "el-correo-de-vuestra-cuenta-de-GitHub"
git clone https://github.com/<organización>/<repositorio>.git
cd <repositorio>
npm install
npm test
```

`npm install` instala las dependencias en `node_modules/`, que no se sube. Si avisa de vulnerabilidades, son de las dependencias de Jest y no del backend: no ejecutéis `npm audit fix`, que cambia `package-lock.json`.

Fallan 4 pruebas de 46, y sus nombres dicen qué se incumple:

- `HU-12 RN-07 · de 09:00 a 10:00 frente a 10:00–11:00: se solapan = false`, y la misma de 11:00 a 12:00.
- `HU-12 CA2 · acepta la franja que empieza cuando acaba la otra`, en la prueba unitaria y en la HTTP.

El error está en `src/domain/Interval.js`, línea 41: `overlaps` compara con `<=`. Las franjas son [inicio, fin): el fin no forma parte de la franja, así que de 10:00 a 11:00 y de 11:00 a 12:00 no se solapan. Lo arregla un miembro con la primera pull request, y otro la revisa:

1. `git switch -c tutorial/franjas-contiguas`
2. En este README, poned el nombre del proyecto (línea 1) y el del equipo (línea 5). Después, `git commit -am "Pone el nombre del proyecto y del equipo"` y `git push -u origin tutorial/franjas-contiguas`.
3. En GitHub, **Compare & pull request**, sin la línea `Closes` (no cierra ninguna tarjeta). **Construir y probar** sale en rojo y GitHub no deja fusionar.
4. En la línea 41, los dos `<=` pasan a `<`: `return this.start < other.end && other.start < this.end;`. Con `npm test`, 46 en verde. Después, `git commit -am "HU-12 CA2: una franja puede empezar cuando acaba otra"` y `git push`.
5. La CI sale en verde. Otro miembro la aprueba (**Files changed → Review changes → Approve**) y se fusiona. Cada miembro hace `git switch main`, `git pull` y `npm test`: 46 en verde.

Del tutorial se copia la forma, no el código. Cada regla va en la clase donde la pone vuestro SDD y el servicio solo coordina. Las pruebas siguen los seis bloques de `test/unit/HU-12-book-room.test.js`, y las HTTP comprueban el código y el cuerpo de la respuesta. Cada prueba prepara sus propios datos (`setUp`, `buildApp`), fija «hoy» con `fixedClock` y empieza su nombre por el criterio: `'HU-xx CAn · …'`.

## D. Antes de la v1.0.0 (domingo 20/12, 23:59)

1. **Quitar el tutorial**, con una pull request:

   ```text
   git rm src/domain/Interval.js src/domain/RoomBooking.js src/services/GeneralBookingPolicy.js src/services/RoomBookingService.js src/services/InMemoryNoticeService.js src/repositories/RoomBookingRepository.js src/http/roomBookingRoutes.js test/unit/HU-12-book-room.test.js test/http/HU-12-book-room.test.js
   ```

   Quitad también las líneas marcadas «Tutorial HU-12» en `src/app.js` y `src/server.js`, con su comentario, y las colecciones `rooms` y `bookings` de `data/preloaded.json`. Si vuestro dominio usa una de estas clases, como `Interval`, se queda, con sus pruebas en el fichero de vuestra historia. `git grep -n "HU-12" -- src test data` no tiene que encontrar nada, y `npm test`, terminar en verde.
2. **Cerrar el README y el tablero**, con la última pull request: el README sin este recuadro ni los apartados A a D y sin ningún texto entre `< >`, todas las tarjetas del MVP en Hecho y la captura `docs/tablero/04-v1.0.0.png`.
3. **Etiquetar y entregar.** Con `main` actualizada y en verde, `git tag v1.0.0` y `git push origin v1.0.0`. La URL del repositorio, en el Campus Virtual. Si antes del plazo hay que cambiar algo, el cambio entra por pull request y la etiqueta se vuelve a poner: `git tag -d v1.0.0`, `git push origin --delete v1.0.0` y otra vez las dos órdenes anteriores.

## 1. Qué hace

<Una subsección por historia implementada, con su identificador, su texto y sus criterios de aceptación con los valores del SRS. La especificación completa de cada historia está en `docs/HU-xx-especificacion.md`.>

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

### HU-xx · <título>

Como <rol>, quiero <acción> para <beneficio>.

- **CA1.** <criterio con sus valores>
- **CA2.** <criterio con sus valores>

## 2. Endpoints

<Para cada operación: una petición de éxito y otra de rechazo, con sus respuestas. Este apartado hace de manual de usuario.>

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

### `<MÉTODO> /<ruta>` · HU-xx

Petición aceptada:

```http
<MÉTODO> /<ruta>
Content-Type: application/json

{ <cuerpo> }
```

Respuesta: `<código>`

```json
{ <respuesta> }
```

Petición rechazada (CAn):

```http
<MÉTODO> /<ruta>
Content-Type: application/json

{ <cuerpo que incumple el criterio> }
```

Respuesta: `<código 4xx>`

```json
{ "reason": "<texto del criterio del SRS>" }
```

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
| `<nombre de la prueba>` | Unitaria | HU-xx CAn |
| `<nombre de la prueba>` | HTTP | HU-xx CAn |

## 5. Evidencias de CI

- Ejecución correcta: <enlace a la ejecución de Actions>
- Ejecución roja que impidió fusionar: <enlace a la ejecución> · <enlace a la pull request>
- Corrección en verde: <enlace a la ejecución>

## 6. Datos precargados

<Qué datos trae `data/preloaded.json` y para qué sirve cada uno: con qué historia y con qué petición del apartado 2 se pueden probar.>

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `products` | 3 productos: detergente (`P-DET`), fresas, que son fresco (`P-FRE`), y leche (`P-LEC`) | HU-19 |
| `registers` | Cajas 1 y 2 | HU-19 |
| `employees` | Cajeros 7 (Lucía) y 8 (Andrés) | HU-19 |
| `sales` | `T-0001` (14/12/2026, caja 1, con tarjeta de fidelización, pagada con tarjeta), para probar CA1 a CA3; `T-0002` (01/11/2026), fuera de plazo, para probar RN-04 | HU-19 |
| `refunds` · `cashCounts` | Vacías al arrancar: las llenan las devoluciones y los arqueos | HU-19 |
| `products` (`soldBy`) | Cada producto dice si se vende por unidad (`UNIT`) o por peso (`WEIGHT`); el tomate pera (`P-TOM`) va por peso, para probar CA3 | HU-11 |
| `offers` | Una oferta del 10 % en la leche (`P-LEC`) del 14 al 27/12/2026, para probar CA2 (una nueva que coincida en fechas la sustituye) | HU-11 |
| `<colección>` | <por ejemplo, 3 salas y 2 reservas activas del grupo G1> | HU-xx |
