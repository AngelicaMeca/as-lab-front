# AS Lab (AUTOScraping Lab)

Frontend de **AUTOScraping Platform v3** — el `platform-web` de la épica EP-7,
renombrado a AS Lab.

Catálogo de scrapers con salud verificada, corridas a demanda y cobro por registro
obtenido.

## Arrancar

```bash
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:3002
```

Con `AS_LAB_API_URL` vacía arranca con fixtures y no necesita nada más. Para
trabajar contra el backend real hay que levantarlo primero (abajo).

## Estado

El backend existe —`D:\as-lab-backend`, FastAPI— pero **no es la API v2 del doc
§10.2**: es la v1 de Crawlos renombrada. EP-5 y T-1.6 siguen abiertos.

Qué sale ya de la API real: el catálogo (63 scrapers activos, 36 empresas), el
detalle, los filtros, el formulario generado del `input_schema` real y el techo de
costo. Qué no: **la salud de los scrapers, porque la v1 no la reporta** (la tabla
`crawlers` solo tiene `active`), y lanzar la corrida, que pide sesión y el login es
EP-6. Las dos cosas se dicen en pantalla en vez de simularse.

El inventario completo de diferencias está en
[`docs/integracion-backend-v1.md`](docs/integracion-backend-v1.md). Es feedback para
T-1.6.

### Modos

| Entorno | Qué sirve |
|---|---|
| `AS_LAB_API_URL` vacía, o `AS_LAB_USE_FIXTURES=1` | fixtures con la auditoría del 18/11/2026 |
| `AS_LAB_API_URL` + `AS_LAB_API_MODE=v1` | el backend real |
| `AS_LAB_API_MODE=v2` | la API del §10.2, cuando exista |

Cambiar de modo no toca ningún componente.

### Conectarse al backend

El front busca la API en `localhost:8000`. Dos formas de que haya algo ahí, y
**no pueden convivir**:

**El servidor, por túnel SSH** — el catálogo real completo (63 scrapers):

```bash
ssh -i "$HOME/.ssh/aslab_debug" -N -L 8000:127.0.0.1:8001 angelica@144.217.15.203
```

Se deja abierto en su propia terminal. Si se cae, el front responde 503 con el
motivo.

**O el backend local en Docker** — más chico (47 scrapers), pero sin red:

```bash
cd /d/as-lab-backend
cp .env.example .env         # local, sin secretos reales
docker compose -f docker-compose.infra.yml up -d aslab-mysql
docker compose up -d aslab-app
docker exec aslab-app alembic upgrade head   # siembra el catálogo
curl http://localhost:8000/api/alive
```

## Comandos

| | |
|---|---|
| `npm run dev` | desarrollo, puerto 3002 |
| `npm run build` | build de producción |
| `npm run typecheck` | `tsc --noEmit` |
| `npm start` | servir el build, puerto 3002 |

## Dónde está qué

```
app/globals.css              capa de tokens — único lugar con hex
app/[lang]/                  páginas públicas (es/en)
app/api/v2/[...path]/        BFF, superficie HTTP para componentes cliente
lib/api/server.ts            única puerta a la API (server-only), elige el modo
lib/api/backend.ts           traducción v1 -> contrato, con los huecos anotados
lib/api/fixtures.ts          la auditoría del 18/11/2026
lib/contract/                schemas Zod del contrato §10.2
components/ui/primitives.tsx primitivas, construidas solo sobre tokens
components/brand/            firmas visuales de autoscraping.com
CLAUDE.md                    reglas del repo
docs/integracion-backend-v1.md  estado de la integración y huecos del contrato
docs/superpowers/specs/      documento de diseño
.claude/agents/              as-lab-design y as-lab-dev
```

Más contexto en `CLAUDE.md`.
