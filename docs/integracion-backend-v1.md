# AS Lab ↔ as-lab-backend — estado de la integración

**Fecha:** 2026-12-02 · **Backend:** `D:\as-lab-backend` (FastAPI, `/api/v1/*`)
**Modo del front:** `AS_LAB_API_MODE=v1`

> El frontend ya consume el backend real. Lo que sigue es el inventario de
> diferencias entre lo que la API v1 devuelve y lo que el contrato del doc
> §10.2 pide. **Es feedback para T-1.6, no una lista de tareas del front.**

---

## 1. Qué quedó conectado

| Pantalla | De dónde sale ahora |
|---|---|
| Catálogo (`/es/scrapers`) | `GET /api/v1/company/list-with-crawlers` + `GET /api/v1/company/{id}/crawlers` |
| Detalle (`/es/scrapers/{slug}`) | `GET /api/v1/crawler/get_by_slug/{slug}` |
| Filtros de categoría y tipo | Derivados del catálogo real |
| Formulario de ejecución | `input_schema` real del scraper (ADR-08) |
| Techo de costo | Calculado por el BFF con la fórmula del backend |
| Lanzar la corrida | **Bloqueado**: `POST /api/v1/crawler/run` pide sesión (EP-6) |

Verificado el 2026-12-02 contra **dos** backends:

| | Empresas | Scrapers activos | Categorías |
|---|---|---|---|
| Local (Docker, migraciones del repo) | 20 | 47 | 4 |
| **Servidor** (túnel SSH, `127.0.0.1:8001`) | **36** | **63** | **6** |

El servidor es el que importa: ahí están los scrapers propios de Crawlos
(dexter, farmaciasplazoleta, mukdise, opensports, vea, srcei, disco, jumbo,
masonline, hiperlibertad, solodeportes, sporting, tumundoconstructor, dnb,
yellowpages) y dos categorías que el seed local no tiene: *Automations* y
*Data for AI*. Las migraciones del repo no alcanzan para reproducirlo.

Las rutas `/es`, `/es/scrapers`, `/en/scrapers` y doce detalles responden 200
contra el servidor, con el log en cero errores.

Toda la traducción v1 → contrato vive en un solo archivo, `lib/api/backend.ts`.
Ningún componente sabe que existe la v1. Cuando llegue la v2 se borra ese
archivo y se cambia `AS_LAB_API_MODE=v2`.

---

## 2. El hueco que importa: la salud no existe

La tabla `crawlers` **no tiene ninguna columna de salud**. Solo `active`
(booleano). No hay 🟢🟡🔴⚪, ni fecha de verificación, ni tasa de éxito por
scraper. `grep -rni health app/` en el backend no devuelve nada.

Eso choca de frente con el principio 2 del doc (§1.2, *catálogo honesto*) y con
RF-CAT-02, que es la regla que decide qué se puede ejecutar.

**Y no es teórico.** Cruzando el catálogo del **servidor** con la auditoría del
18/11/2026 que está en `lib/api/fixtures.ts`: los nueve scrapers auditados
están activos y ejecutables, con o sin problemas conocidos.

**Los 22 scrapers propios del §2.4 están en el catálogo del servidor, los 22
activos y ejecutables. Funcionan 3.**

#### 🟢 Funcionan (3) — el catálogo está bien

| Slug en el servidor |
|---|
| `farmaciasplazoleta-discovery-by-keyword` |
| `dexter-discovery-by-keyword` |
| `mukdise-discovery-by-keyword` |

#### 🔴 Rotos (15) — publicados y ejecutables, sin ninguna marca

| Slug en el servidor | Causa (§2.4) |
|---|---|
| `mercadolibre-pdp` | bloqueo de MercadoLibre + proxy Evomi dado de baja |
| `ml-discovery-by-seller` | ídem |
| `mercadolibre-discovery-pdp-by-keyword` | ídem |
| `vea-discovery-by-keyword` | VTEX cambió su GraphQL |
| `jumbo-discovery-by-keyword` | VTEX |
| `masonline-discovery-by-keyword` | VTEX |
| `disco-discovery-by-keyword` | VTEX |
| `farmacity-discovery-by-keyword` | VTEX |
| `farmaciasdelpueblo-discovery` | VTEX |
| `farmalife-discovery-by-keyword` | VTEX |
| `sporting-discovery-by-keyword` | VTEX |
| `hiperlibertad-discovery-by-keyword` | — |
| `tumundoconstructor-discovery-by-keyword` | — |
| `yellowpages-discovery-by-keyword` | — |
| `solodeportes-discovery-by-keyword` | **scrapea Opensports**: devuelve datos de otro sitio |

El último es el peor de todos: no falla, **devuelve datos equivocados**. Un
chequeo de salud que solo mire "la corrida terminó" no lo detecta nunca, y el
cliente paga por registros de un sitio que no pidió.

#### 🟡 Degradados (3) — publicados sin el aviso que pide RF-CAT-02

| Slug en el servidor | Problema |
|---|---|
| `opensports-discovery-by-keyword` | precio en 0 |
| `alibaba-discovery-by-keyword` | moneda equivocada |
| `dnb-discovery-by-keyword` | intermitente, no respeta el límite de registros |

#### ⚪ Sin probar (1)

`srcei-por-patente` — requiere credenciales del cliente. Activo y ejecutable, y
además con el precio 333× fuera de escala (ver más abajo).

---

Los slugs reales **no coinciden** con los que usan los fixtures: los del
servidor llevan sufijo (`dexter-discovery-by-keyword`, no `dexter-discovery`).
Cualquier link escrito a mano contra los fixtures va a dar 404 contra el
servidor.

### Qué hace el front mientras tanto

Se agregó `health_source` al contrato (`lib/contract/scrapers.ts`), con dos
valores: `verified` y `unreported`. Existe para no tener que elegir entre dos
mentiras:

- pintar todo de verde → catálogo deshonesto, el problema que la v3 resuelve;
- pintar todo de gris y bloquearlo → también falso, porque el backend **sí** los
  ejecuta (`get_runnable_crawler` corre cualquier scraper activo).

Con `health_source: 'unreported'` el front dice exactamente lo que sabe: el
scraper está publicado, se puede ejecutar, y **nadie verificó que los datos
salgan bien**. Eso aparece en tres lugares: la insignia "Sin verificar", el
aviso dentro del panel de ejecución, y la barra fija del pie.

Cuando la API empiece a reportar salud, el campo pasa a `verified` y no hay que
tocar nada más.

### Un hueco relacionado

`list-with-crawlers` **filtra los inactivos**, así que los 49 scrapers pausados
(de 96 en total) no se pueden listar. El doc pide que los 🔴 **se listen**, al
final y marcados: un cliente que busca "mercadolibre" tiene que enterarse de que
existe y está caído, no concluir que nunca lo tuvimos. Hoy eso no es posible.

---

## 3. Inventario completo de diferencias

| # | Lo que pide el contrato (§10.2) | Lo que da la v1 | Qué hace el front | Dueño |
|---|---|---|---|---|
| 1 | `health`, `health_checked_at` | nada (solo `active`) | `unknown` + `health_source: 'unreported'` | EP-2 / §11.6 |
| 2 | Listar los pausados | `list-with-crawlers` los filtra | no los puede mostrar | T-1.6 |
| 3 | `provider` (`own`/`brightdata`) | `external_crawler_id` existe en la tabla, ningún endpoint público lo devuelve | `provider: null`, y el filtro de origen **se esconde** | RF-CAT-06 |
| 4 | Precio en USD | créditos por registro (`crawler_price_per_record`) | muestra créditos, con la unidad dicha | Q2 |
| 5 | `POST /runs/estimate` | `preview_run()` existe pero **solo por MCP** | el BFF replica la fórmula y lo marca `computed_by: 'front'` | T-1.6 |
| 6 | Ejemplo de output real y no vacío | lee `extras/output_samples/<slug>.json`, **carpeta que no existe en el repo** | tabla vacía con su estado vacío | RF-CAT-04 |
| 7 | Un endpoint de lista completo | slug solo en `list-with-crawlers`; tipo e `input_schema` solo en `/company/{id}/crawlers` | dos llamadas unidas por `crawler_id` | T-1.6 |
| 8 | `default_max_records`, `timeout_s` | no hay columnas | `null`; la fila se omite en el detalle | T-1.6 |
| 9 | `views` | no se cuentan | `0`; la insignia no se muestra | — |
| 10 | Paginación por cursor | `.all()` sin paginar | trae todo y filtra en cliente | RNF-REN-04 |
| 11 | Cuerpo de error del §10.1 | `{success, result, code, message, data}` | el BFF lo traduce | T-1.6 |
| 12 | Tipos de input del §10.2 | `array, boolean, country, date, number, object, string, text, url` | mapeados; `object` → `unsupported`, deshabilitado y avisando | ADR-08 |

### Dos cosas del catálogo del servidor que conviene mirar

No son bugs del front y no las toqué, pero se ven desde acá:

- **`srcei-por-patente` cuesta 50.000 créditos por registro**, contra 300 ó 150
  de todos los demás: 333 veces más. Por 1.000 registros son **50.000.000 de
  créditos**, que a la tasa del pack S son unos **USD 580** contra los ~USD 3,50
  del resto. Si es a propósito (es una consulta al registro civil chileno, puede
  tener costo real por consulta) hay que decirlo en la ficha; si es un cero de
  más, hoy está publicado.
- **`universal-crawler-collect-by-url`, de `example.com`**, categoría *Data for
  AI*, descripción "Universal crawler for any website". Tiene pinta de scraper de
  prueba, y está activo y publicado en el catálogo como cualquier otro.

### Cosas del backend que vale notar

- **`company_logo` guarda un color, no una URL** (`"#0A66C2"`). Se usa con
  `acronym` y `acronym_color`. El front lo ignora: `logo_url: null`. Si se
  quiere usar la identidad de marca por empresa en las tarjetas, el dato está.
- **`error_status_middleware` ya devuelve el status HTTP real** a partir del
  `code` del cuerpo. Buen arreglo: el BFF se apoya en eso.
- **`validate_inputs` chequea tipos**: un `number` tiene que llegar como número
  y un `boolean` como booleano, o la corrida se rechaza con 422. El formulario
  ahora convierte antes de enviar (`coerce()` en `run-panel.tsx`).
- **Los 91 scrapers del seed son todos de Bright Data** (`external_provider = 'brightdata'`
  en `extras/scrapers.csv`). Los propios de Crawlos entran por migraciones
  posteriores (farmacias, reddit, alibaba, mercadolibre).

---

## 4. Lo que falta para cerrar el circuito

Lanzar una corrida necesita las tres cosas, en este orden:

1. **Login en AS Lab** (EP-6 / T-7.2). `POST /api/v1/crawler/run` exige un JWT
   de usuario con scope `client`, que sale de `POST /api/auth/`. Un PAT no
   sirve: la v1 solo lo acepta en `/mcp`.
2. **Saldo visible.** `GET /api/v1/usuario/user_credits_and_subscription` da el
   saldo, también con sesión. Hoy el techo de costo no puede decir "te alcanza".
3. **Suscripción activa.** `get_instance_slots` rechaza la corrida si el usuario
   no tiene un plan vigente con `max_instances`. Eso toca la Q2 y la Q14.

Hasta entonces el botón de ejecutar devuelve **401 `AUTH_REQUIRED`** con el
motivo escrito. No se manda la corrida sin sesión: el backend reservaría
créditos de un usuario que no es el que está mirando la pantalla.

---

## 5. Cómo levantar las dos cosas

El front siempre busca la API en `localhost:8000`. Ahí puede haber dos backends
distintos, y **no pueden convivir**: los dos quieren ese puerto.

### Opción A — el servidor, por túnel SSH (recomendada)

Es la que da el catálogo real completo: 63 scrapers, incluidos los propios.

```bash
ssh -i "$HOME/.ssh/aslab_debug" -N -L 8000:127.0.0.1:8001 angelica@144.217.15.203
```

Dejarlo abierto en su propia terminal: `-N` no ejecuta nada, solo reenvía. La
cuenta `angelica` del servidor no tiene shell (solo túnel), así que ese comando
no sirve para entrar a la máquina, y está bien que sea así.

Si el túnel se cae, el front devuelve **503 con el motivo escrito**, no una
página en blanco.

> **El túnel es una sola conexión TCP multiplexada.** Por eso el adaptador
> limita a 5 llamadas en vuelo (`MAX_IN_FLIGHT`) y reintenta una vez: con 36
> pedidos en paralelo, el túnel tiraba conexiones con `fetch failed`. Contra un
> backend local no se nota.

### Opción B — backend local en Docker

Sirve para trabajar sin red, pero el catálogo es más chico (47 scrapers) porque
las migraciones del repo no traen todo lo que hay en el servidor.

```bash
cd /d/as-lab-backend
docker compose -f docker-compose.infra.yml up -d aslab-mysql
docker compose up -d aslab-app
docker exec aslab-app alembic upgrade head     # siembra el catálogo
curl http://localhost:8000/api/alive
```

### El front

```bash
cd /d/as-lab-front
npm run dev                                     # http://localhost:3002
```

El `.env` del backend y el `.env.local` del front son **locales y están en
`.gitignore`**. El `.env` del backend no tiene ningún secreto real: Stripe,
SendGrid, S3 y Bright Data quedaron vacíos a propósito, así que todo lo que
dependa de ellos falla, y eso es correcto en desarrollo.

Para volver a fixtures sin tocar código: `AS_LAB_USE_FIXTURES=1`.

La huella del servidor, por si hay que confirmarla con devops:
`SHA256:4Ucr3Uq5FZ87nxiVy74GMVL8Kd1UfFZjG7UUUnlcZbQ` (ED25519).

---

## 6. Preguntas que esto deja sobre la mesa

| Pregunta | Dueño | Por qué apareció ahora |
|---|---|---|
| ¿Quién verifica la salud de los scrapers y cada cuánto? | Francisco / Emiliano | Sin esto, el catálogo honesto no se puede cumplir (ítem 2 arriba) |
| Q2: ¿cuánto vale un crédito? | Francisco | Los packs dan tres tasas distintas (2,5M/USD 29; 10M/USD 109; 25M/USD 259), así que el front no puede elegir una |
| ¿Se publican los scrapers pausados en el catálogo? | Francisco | El doc dice que sí; la API hoy no deja |
| ¿AS Lab se autentica como servicio o como usuario? | Emiliano | Define si alcanza un PAT o hace falta el login completo |
| ¿El precio de `srcei-por-patente` es correcto? | Francisco | 333× el de cualquier otro, y está publicado |
| ¿`universal-crawler-collect-by-url` (example.com) va en el catálogo? | Francisco | Parece un scraper de prueba y está activo |
| ¿Cómo se reproduce el catálogo del servidor en local? | Emiliano | Las migraciones del repo dan 47 de los 63 scrapers |
