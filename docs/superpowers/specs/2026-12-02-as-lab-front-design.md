# AS Lab — documento de diseño

**Fecha:** 2026-12-02 · **Estado:** registro, pendiente de revisión
**Decidido por:** Francisco Battan (PO) · **Redactado con:** Claude Code

> El PO eligió el enfoque A y dijo que el diseño se revisa después. Este documento
> queda como registro de lo que se construyó y por qué, no como traba previa.
> Las decisiones marcadas **(mía)** las tomó el redactor por falta de respuesta y
> se pueden revertir.

---

## 1. Intención

AS Lab (AUTOScraping Lab) es el frontend de **AUTOScraping Platform v3**: el
`platform-web` de la épica **EP-7** del documento de requisitos, renombrado.

Un cliente entra, encuentra un scraper del catálogo unificado (propios + Bright
Data), carga inputs, ejecuta una corrida a demanda y descarga resultados. Paga por
registro obtenido.

### Por qué ahora

Crawlos, la plataforma actual, llegó a un estado conocido y documentado: de 22
scrapers propios solo 3 funcionaban, 15 estaban rotos sin que nadie se enterara, y
nunca entró un pago real. La v3 se construye casi de nuevo con esas lecciones.

El frontend carga una promesa concreta del producto: **un catálogo honesto**. Si la
web muestra scrapers que no funcionan como si funcionaran, la v3 repite el problema
que viene a resolver, con mejor tipografía.

---

## 2. Objetivos, no-objetivos, anti-objetivos

### Objetivos

- Del aterrizaje al formulario de ejecución en **≤ 2 clics** (doc §5.3, tarea Asana
  "Cambiar el landing UX/UI").
- Tarjetas de scraper que contesten en la tarjeta misma: qué extrae, qué necesita,
  cuánto cuesta, si funciona (RF-WEB-02, §12.3).
- Catálogo y detalle públicos, sin cuenta (RF-CAT-04, RF-WEB-03).
- Continuidad visual con autoscraping.com, sin heredar su densidad decorativa en
  pantallas de datos.
- Poder construir hoy, sin backend, contra un contrato tipado que sirva de feedback
  para T-1.6.

### No-objetivos (esta etapa)

- Autenticación, dashboard de cliente, panel admin: son T-7.3 y T-7.4, y dependen
  de EP-5 y EP-6.
- Página de precios: bloqueada por Q2 (modelo de negocio).
- Docs de API y MCP: dependen del OpenAPI de T-1.6.

### Anti-objetivos

Lo que haría fracasar esto aunque funcione:

- **Un catálogo de demo todo en verde.** Esconde exactamente el problema que la v3
  resuelve y genera expectativas falsas internas.
- **Una UI que simula corridas que no existen.** Mostrar progreso de algo que no
  corre es peor que un error honesto.
- **Precios presentados como definitivos** antes de que Francisco cierre la Q2.
- **Un dashboard con la estética de la landing.** Bonito en una captura, ilegible
  en una jornada de trabajo.

---

## 3. Restricciones

- **No existe la API v2** (EP-5). El contrato está propuesto en el §10.2 y T-1.6
  está abierto.
- **Preguntas abiertas con dueño:** Q1 (nombre y dominios), Q2 (modelo de negocio),
  Q9 (activación), Q14 (saldo negativo y concurrencia), Q15 (retención), Q16
  (idiomas).
- **Doc §13.3:** nadie hace push a `main`; los agentes preparan commits y PRs.
- El repo vive en `AngelicaMeca/as-lab-front`, cuenta personal, no en la org
  `autoscraping`. Señalado al PO; sin decisión.

---

## 4. Enfoques considerados

| | Enfoque | A favor | En contra |
|---|---|---|---|
| **A** ✅ | App propia en `as-lab-front` con capa de tokens documentada | Deploy y riesgo independientes del sitio de marketing; coincide con ADR-10 (`platform-web` separado); el repo ya existía | El hilo de diseño hay que mantenerlo a propósito |
| B | Route group dentro de `autoscraping-front-next` | Consistencia visual gratis, un solo deploy | Mezcla sitio SEO con app autenticada; cada deploy de la app toca la web comercial; contradice ADR-10 |
| C | Monorepo con paquete `@as/ui` compartido | Fuente única de componentes | Prematuro con un solo consumidor nuevo; obliga a reestructurar un repo que funciona y publica |

**Elegido: A**, por el PO. B ahorra trabajo hoy y lo cobra en acoplamiento; C
resuelve un problema que todavía no existe.

El riesgo de A —que los diseños diverjan— se mitiga con la capa de tokens y el
agente `as-lab-design`, que es precisamente lo que el PO pidió crear.

---

## 5. Decisiones de diseño

### 5.1 Dos zonas, una paleta

La decisión central. Misma paleta, intención distinta:

- **Zona pública** (`data-zone="public"`): navy, gradientes, orbes, títulos
  grandes. Continuidad con la web comercial, que es el activo.
- **Zona app** (sin atributo): superficies claras, densidad alta, violeta solo como
  acento de acción y estado. Cero decoración.

Un componente no sabe en qué zona vive: lee variables de superficie
(`--surface`, `--text`, `--surface-border`) que define el contenedor. Por eso las
mismas primitivas sirven en las dos.

### 5.2 Capa de tokens como única fuente de color

`app/globals.css` es el único archivo donde puede aparecer un hex. Regla verificable:

```bash
grep -rnE "#[0-9a-fA-F]{6}" app components   # debe dar vacío
```

Sin esto, dos pantallas del mismo producto terminan con dos violetas distintos.

### 5.3 Fixtures con la salud real

El catálogo de hoy usa los scrapers reales de la auditoría del 18/11/2026, con su
salud real: 5 sanos, 2 degradados, 2 rotos, 1 sin verificar. Decisión deliberada
**(mía)**, alineada con el principio de catálogo honesto.

Los scrapers rotos **se listan**, al final y marcados, en vez de desaparecer: un
cliente que busca "mercadolibre" tiene que enterarse de que existe y está caído, no
concluir que nunca lo tuvimos. Lo que no puede es ejecutarlos (RF-CAT-02).

### 5.4 Fallar honesto donde no hay backend

`createRun` devuelve 501 con mensaje claro. El formulario, la validación y el cálculo
de costo máximo funcionan de verdad; lo que no existe, lo dice.

Hay un aviso permanente de "datos de demostración" mientras el BFF sirva fixtures.
Desaparece solo cuando `AS_LAB_API_URL` apunte a la API real.

### 5.5 El contrato como artefacto de ida y vuelta

`lib/contract/*.ts` son schemas Zod derivados del §10.2. Validan la respuesta de la
API real antes de usarla: si la API se desvía del contrato, el front falla con un
mensaje claro en vez de romperse después con un `undefined`.

Cuando T-1.6 cierre el OpenAPI, estos schemas se generan de ahí. Hasta entonces,
toda diferencia encontrada al integrar es feedback para T-1.6.

### 5.6 Decisiones tomadas por falta de respuesta **(mías)**

- **Routing con `[lang]` desde el día uno** (es/en), igual que el sitio. Agregar un
  idioma después es trivial; agregar el segmento después toca todas las rutas.
  Pendiente: Q16.
- **Redirect 307 en vez del 301 del sitio.** Un 301 queda cacheado en navegador y
  Cloudflare; mientras la Q16 no esté cerrada no conviene grabar en piedra que `/`
  va a `/es`.
- **`noindex` global** hasta el lanzamiento (lo levanta EP-12).
- **Next 16 / React 19 / Tailwind 4**, contra el Next 13.5 / Tailwind 3 del sitio.
  Es una app nueva que va a vivir años, y el `@theme` CSS-first de Tailwind 4 *es*
  la capa de tokens que este diseño necesita.

---

## 6. Qué se construyó

| Área | Estado |
|---|---|
| Capa de tokens y sistema de diseño | Completo |
| Primitivas (Button, Input, Textarea, Select, Label, Badge, Callout) | Completo |
| Firmas de marca (BrandBar, IconTile, GradientText, OrbField) | Completo |
| Contrato Zod: catálogo, corridas, errores | Completo para lo que usa el front |
| BFF (servidor + superficie HTTP) | Completo, modo fixtures |
| Landing (RF-WEB-01) | Primera versión |
| Catálogo con búsqueda y filtros (RF-CAT-01..05) | Completo |
| Tarjeta de scraper (RF-WEB-02, §12.3) | Completo |
| Panel de ejecución en 1 clic (§12.3) | Formulario y costo; ejecución bloqueada por EP-5 |
| Detalle de scraper (RF-CAT-04, RF-WEB-03) | Completo |
| i18n es/en | Estructura completa, textos cargados |
| Dashboard cliente (T-7.3) | No empezado — depende de EP-5/EP-6 |
| Panel admin (T-7.4) | No empezado — depende de EP-5 |
| Precios | No empezado — bloqueado por Q2 |
| e2e (T-7.5) | No empezado |

---

## 7. Lo que queda a criterio de quien siga

- Cuándo pasar el filtrado del catálogo de cliente a servidor (hoy es en cliente
  sobre la lista completa; a unos cientos de scrapers hay que mover al endpoint
  `GET /scrapers`, que el BFF ya expone).
- Estrategia de caché del catálogo (RNF-REN-04 sugiere ISR o Redis).
- Cómo se muestra el progreso en vivo de una corrida cuando exista EP-5: webhook,
  polling con `Retry-After` (RF-RES-07) o streaming.
- Tests: RNF-CAL-01 pide e2e de CU-02, CU-03, CU-06 y CU-08. Ninguno es construible
  hasta que haya backend.

---

## 8. Preguntas abiertas que bloquean trabajo de este repo

| | Pregunta | Dueño | Bloquea |
|---|---|---|---|
| Q1 | Nombre final y dominios | Francisco | metadata, canonical, EP-11 |
| Q2 | Modelo de negocio | Francisco | página de precios, números del catálogo |
| Q16 | Idiomas | Angelica | si el inglés se completa o se saca |
| — | ¿El repo se mueve a la org `autoscraping`? | Francisco | CI/CD, CODEOWNERS |
| — | T-1.6 contrato OpenAPI v2 | Emiliano | toda la integración real |

---

## 9. Adenda del 2026-12-02: apareció el backend

El PO entregó `D:\as-lab-backend` el mismo día y el front se conectó. Lo que eso
cambia respecto de lo escrito arriba:

- **El §3 decía "no existe la API v2". Sigue siendo cierto.** Lo que existe es la
  v1 de Crawlos renombrada (`/api/v1/*`). El §5.5 ("el contrato como artefacto de
  ida y vuelta") funcionó como se esperaba: la integración produjo una lista de
  doce diferencias, que es feedback para T-1.6 y está en
  `docs/integracion-backend-v1.md`.

- **El §5.3 (fixtures con la salud real) resultó más importante de lo previsto.**
  La v1 no tiene columna de salud: solo `active`. Y `mercadolibre-pdp`, que la
  auditoría del 18/11/2026 encontró roto, está `active = 1` en la base. Conectar la
  API real sin más lo publicaría como si funcionara, que es exactamente el problema
  que la v3 viene a resolver.

  La respuesta fue agregar `health_source` (`verified` | `unreported`) al contrato,
  una decisión **(mía)**: ni pintar todo de verde ni bloquear todo, sino decir
  "publicado, se puede ejecutar, nadie verificó los datos". Se puede revertir en
  cuanto EP-2 reporte salud de verdad.

- **El §5.4 (fallar honesto) cambió de motivo.** `createRun` ya no falla porque no
  haya backend: falla con 401 porque la corrida se lanza con la cuenta del usuario
  y AS Lab no tiene login (EP-6).

- **Apareció una decisión nueva: la unidad del precio.** El backend cobra en
  créditos, y los tres packs dan tres tasas crédito→USD distintas (2,5M/USD 29;
  10M/USD 109; 25M/USD 259). Elegir una sería contestar la Q2, así que el front
  muestra créditos y lo dice. El contrato pasó de `price_per_1k_records_usd` a
  `price_per_1k_records` + `price_unit`.
