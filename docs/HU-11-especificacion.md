# HU-11 · Definir oferta temporal

Responsable: José Ángel Sánchez Ballina · Rama: `feature/HU-11-ofertas` · Prioridad: Must

## Historia (SRS v1.2 · §5)

Como responsable de compras, quiero definir una oferta temporal, para incentivar ventas en fechas clave.

Caso de uso: **CU-11 · Definir oferta**. Requisitos y reglas: **RF-08**, **RN-01**, **RN-05**, **P-10**, **P-11**.

## Criterios de aceptación, con sus valores

| Criterio | Dado | Cuando | Entonces |
|---|---|---|---|
| **CA1** | Una nueva oferta por volumen | Configuro los escalones | El sistema exige sus parámetros: cada escalón con una cantidad mínima (2 o más) y un precio por unidad. Sin ellos se rechaza: «Una oferta por volumen exige sus escalones con la cantidad mínima y el precio» |
| **CA2** | Una oferta que coincide en fechas con otra del mismo producto | Intento guardarla | La nueva se guarda y **sustituye** a la anterior (P-11, acordado con el cliente en la entrevista E-01) |
| **CA3** | Un producto que se vende por peso | Intento definir un 2x1 | Se rechaza: «El 2x1 solo se admite en productos por unidad». Lo mismo con el 3x2 |

## Reglas

- **RN-05.** Solo se permiten descuentos en porcentaje (de 1 a 99), 2x1, 3x2 y precios especiales por volumen, siempre con un periodo de vigencia. Cualquier otro tipo se rechaza: «Tipo de oferta no permitido: solo porcentaje, 2x1, 3x2 o volumen».
- **RN-01 y RF-08.** Dos ofertas no se acumulan sobre el mismo producto: por eso una oferta que se solapa sustituye a la anterior (P-11).
- **Periodo de vigencia.** Va del día de inicio al día de fin, **ambos incluidos**. Dos ofertas que comparten un día se solapan. Una que empieza el día después de que acabe la otra no se solapa.
- **CU-11, flujo 3a.** Si la fecha de fin es anterior a la de inicio, se rechaza: «La fecha de fin no puede ser anterior a la de inicio». Una oferta de un solo día (inicio igual al fin) es válida.

## Apartados del SDD

| Apartado | Pieza | Código |
|---|---|---|
| 2.2 · Clases (CRC Oferta) | `Oferta`: producto, tipo y periodo de vigencia; dice si está vigente en una fecha | `src/domain/Offer.js` |
| 2.2 · Clases (CRC Intervalo) | `Intervalo`: periodo de vigencia; dice si se solapa con otro | `src/domain/Interval.js` |
| 2.2 · Estrategias | `TipoOferta` con `OfertaPorcentaje`, `OfertaLlevaPaga` (2x1 y 3x2) y `OfertaPorVolumen` | `src/domain/offerTypes.js` |
| 2.2 · Clases (CRC ServicioInventario) | Mantener las ofertas, comprobando que no se solapen | `src/services/InventoryService.js` |
| 2.4 · Contratos | `ServicioInventario.guardarOferta(oferta)` | `InventoryService.saveOffer(request)` |
| 2.1 y 3.2 · Datos e integridad | `RepositorioInventario.guardarOferta`: comprobar el solapamiento al guardar (RN-01, RF-08) | `src/repositories/OfferRepository.js` (`saveReplacing`) |
| 4.2 · Secuencia 2 (CU-11) | Interfaz → `guardarOferta` → repositorio | `src/http/offerRoutes.js` → `POST /offers` |

**Cambio respecto al SDD v1.2.** La secuencia 2 y el contrato de `guardarOferta` rechazan la oferta que se solapa (`OfertaSolapada`). El cliente decidió en la entrevista E-01 (P-11, SRS v1.2) que **la nueva sustituye a la anterior**, y así está programado. Hay que actualizar ese diagrama en Modelio y exportarlo a `docs/modelos/` (comprobación 1.5 de la rúbrica).

## Endpoint

`POST /offers` · cuerpo:

```json
{ "product": "P-DET", "type": "PERCENTAGE", "percentage": 20, "start": "2026-12-20", "end": "2026-12-31" }
```

Según el tipo: `"percentage"` en `PERCENTAGE`, `"tiers": [{ "minQuantity": 3, "unitPrice": 4 }]` en `VOLUME`, y nada más en `2X1` y `3X2`. Las fechas van con el formato `AAAA-MM-DD`.

| Caso | Código | Cuerpo |
|---|---|---|
| Aceptada | `201` | La oferta: `id`, `product`, `type`, sus parámetros, `start`, `end` y `replaces` (ids de las ofertas a las que sustituye, P-11) |
| Volumen sin escalones (CA1) | `400` | `{ "reason": "Una oferta por volumen exige sus escalones con la cantidad mínima y el precio" }` |
| 2x1 o 3x2 en un producto por peso (CA3) | `400` | `{ "reason": "El 2x1 solo se admite en productos por unidad" }` |
| Porcentaje fuera de 1 a 99 | `400` | `{ "reason": "El porcentaje de descuento tiene que estar entre 1 y 99" }` |
| Tipo no permitido (RN-05) | `400` | `{ "reason": "Tipo de oferta no permitido: solo porcentaje, 2x1, 3x2 o volumen" }` |
| Fin anterior al inicio (CU-11, 3a) | `400` | `{ "reason": "La fecha de fin no puede ser anterior a la de inicio" }` |
| Datos incompletos o fechas no válidas | `400` | `{ "reason": "Faltan datos de la oferta o no son válidos" }` |
| Producto inexistente | `404` | `{ "reason": "No existe el producto P-XXX" }` |

## Pruebas

- `test/unit/HU-11-define-offer.test.js`: 38 pruebas contra `Offer`, los tipos de oferta, `OfferRepository` e `InventoryService`. Incluyen particiones de equivalencia (porcentajes 1, 50 y 99 válidos, y 0, 100, -5, 12,5 o sin valor, no válidos; escalones válidos y seis formas de escalones no válidos) y valores límite (ofertas que comparten un día o empiezan al día siguiente; inicio igual al fin o un día después).
- `test/http/HU-11-define-offer.test.js`: 12 pruebas HTTP contra `POST /offers`.

Para ejecutar solo las de esta historia: `npx jest -t "HU-11"`.

## Datos

`createApp` recibe `products` (los mismos productos que usa la HU-19, con el campo `soldBy`: `UNIT` o `WEIGHT`) y `offers` (un `OfferRepository`). En `data/preloaded.json` están el tomate pera (`P-TOM`), que se vende por peso, y una oferta del 10 % en la leche (`P-LEC`) del 14 al 27 de diciembre.
