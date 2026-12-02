# AS Lab (AUTOScraping Lab)

Frontend de **AUTOScraping Platform v3**. Es el `platform-web` de la épica **EP-7**
del documento de requisitos; el producto se renombró a AS Lab, el documento todavía
lo llama `platform-web`.

Documento de requisitos: `AUTOScraping-platform-v3-documento-de-requisitos-y-trabajo.md`
(hoy en `C:\Users\Angelica Meca\Downloads\`). Es la fuente de verdad después de las
decisiones del Product Owner en Asana.

## Agentes de este repo

- **`as-lab-design`** — cualquier cosa visible. Custodia el hilo de diseño de
  autoscraping.com y la separación entre zona pública y zona app.
- **`as-lab-dev`** — features, rutas, BFF, contrato, datos.

Para UI, los dos: `as-lab-dev` arma comportamiento, `as-lab-design` valida lo visual.

## Stack

Next.js 16 (App Router) · React 19 · Tailwind 4 (tokens CSS-first) · Zod · lucide-react.
TypeScript estricto. Sin librería de componentes: las primitivas son propias y viven
en `components/ui/primitives.tsx`.

## Arquitectura

```
Componente servidor ──► lib/api/server.ts ──┬─► fixtures locales
Componente cliente  ──► fetch /api/v2/*  ───┤
   └─► app/api/v2/[...path]/route.ts ───────┼─► lib/api/backend.ts ──► as-lab-backend (v1)
                                            └─► API v2 real (cuando exista)
```

`lib/api/server.ts` es **la única puerta a la API v2** (doc §12.1). Lleva
`import 'server-only'`: si un componente cliente lo importa, el build falla.
El token nunca llega al navegador. Nunca pongas una URL de API en `NEXT_PUBLIC_*`.

## Estado: el backend existe, pero no es la API v2

El backend real vive en `D:\as-lab-backend` (FastAPI, `/api/v1/*`). **No es la API
v2 del doc §10.2**: es la v1 de Crawlos renombrada. EP-5 y T-1.6 siguen abiertos.

Tres modos, elegidos por entorno (`.env.example`), sin tocar ningún componente:

| `AS_LAB_API_MODE` | Qué sirve |
|---|---|
| sin `AS_LAB_API_URL` | `lib/api/fixtures.ts`: la auditoría del 18/11/2026 |
| `v1` | el backend real, traducido en `lib/api/backend.ts` |
| `v2` | la API del §10.2, cuando exista |

**Toda la diferencia v1 ↔ contrato vive en `lib/api/backend.ts`**, con cada hueco
anotado y su ID. El inventario completo está en
[`docs/integracion-backend-v1.md`](docs/integracion-backend-v1.md): es **feedback
para T-1.6**, no una lista de parches del front.

Lo más importante de ese inventario: **la v1 no reporta salud de scrapers.** La
tabla `crawlers` solo tiene `active`. Por eso el contrato tiene `health_source`
(`verified` | `unreported`): con `unreported` el front dice "publicado, se puede
ejecutar, nadie verificó los datos" en vez de mentir en verde o bloquear todo.
Hoy la v1 publica como activo `mercadolibre-pdp`, que la auditoría encontró roto.

Lo que no se puede hacer falla diciéndolo: `createRun` devuelve **401
`AUTH_REQUIRED`** contra la v1 (la corrida pide sesión y el login es EP-6) y 501
en fixtures. Nunca una corrida falsa.

## Reglas duras

1. **Ningún hex fuera de `app/globals.css`.** Verificá: `grep -rnE "#[0-9a-fA-F]{6}" app components`
2. **`isRunnable()`** en `lib/contract/scrapers.ts` es la única autoridad sobre si un
   scraper se puede ejecutar (RF-CAT-02). No compares `health` a mano.
3. **Precio por 1.000 registros**, no por registro (§12.3), y **en la unidad que
   dijo la API**: la v1 cobra en créditos, y cuánto vale un crédito es la Q2. Usá
   `formatPrice(valor, unidad, t.units.credits)`, nunca `formatUsd` a secas.
4. **El costo previo es un techo**, no una predicción (RF-CRE-02).
5. **Output de ejemplo en tabla**, nunca JSON crudo (§12.3).
6. **Formularios generados del schema** (ADR-08), nunca uno a mano por scraper.
7. **Color nunca es el único portador de información** (RNF-USA-02).

## Decisiones que NO toma quien programa

Son preguntas abiertas del §19 con dueño asignado:

| | Pregunta | Dueño |
|---|---|---|
| Q1 | Nombre final del producto y dominios | Francisco |
| Q2 | Modelo de negocio: planes, precios, créditos | Francisco |
| Q9 | Activación de cuentas automática o manual | Francisco |
| Q14 | Saldo negativo; encolar vs rechazar | Francisco |
| Q15 | Retención de resultados | Francisco |
| Q16 | Idiomas del sitio | Angelica |

Todo precio en el código va marcado como provisorio. Si una tarea depende de una de
estas, hacé el resto y decí qué quedó pendiente con el ID.

## Convenciones (doc §13.3)

- Ramas `tipo/ID-descripcion` — `feat/RF-CAT-03-filtros-catalogo`
- Conventional Commits citando el ID — `feat(catalog): filtros (RF-CAT-03)`
- **Nadie hace push a `main`.** Los agentes preparan commits y PRs; el push lo hace
  una persona o el pipeline.

## Verificación

```bash
npx tsc --noEmit
npm run build
npm run dev    # puerto 3002
```

Y contra el backend real, que es el modo por defecto en local:

```bash
cd /d/as-lab-backend
docker compose -f docker-compose.infra.yml up -d aslab-mysql
docker compose up -d aslab-app
docker exec aslab-app alembic upgrade head   # siembra el catálogo
curl http://localhost:8000/api/alive
```

Probá **los dos modos** cuando toques datos: `AS_LAB_USE_FIXTURES=1` y sin ella.
Un cambio que funciona con fixtures puede romperse con la v1, que tiene menos
campos.

Un build verde no prueba que renderice: los errores de frontera servidor/cliente
salen recién en runtime. Si pasás datos a un componente `'use client'`, probalo
corriendo y mirá el log del server, no solo el código HTTP.
