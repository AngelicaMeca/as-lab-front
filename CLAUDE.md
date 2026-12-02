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
Componente servidor ──► lib/api/server.ts ──► API v2 real  o  fixtures
Componente cliente  ──► fetch /api/v2/*  ──► app/api/v2/[...path]/route.ts ──► idem
```

`lib/api/server.ts` es **la única puerta a la API v2** (doc §12.1). Lleva
`import 'server-only'`: si un componente cliente lo importa, el build falla.
El token nunca llega al navegador. Nunca pongas una URL de API en `NEXT_PUBLIC_*`.

## Estado: el backend no existe

La API v2 es EP-5 y no está construida. `lib/contract/*.ts` son schemas Zod derivados
del §10.2 propuesto, y son la fuente de verdad del front hasta que T-1.6 cierre el
OpenAPI. Al integrar, cualquier diferencia con la API real es **feedback para T-1.6**,
no un parche silencioso del front.

Hoy el BFF sirve `lib/api/fixtures.ts`: los scrapers reales con la salud real de la
auditoría del 18/11/2026 (de 22 propios, 3 sanos). Lo que todavía no se puede hacer
falla diciéndolo — `createRun` devuelve 501, no una corrida falsa.

Se cambia a API real con variables de entorno (`.env.example`), sin tocar componentes.

## Reglas duras

1. **Ningún hex fuera de `app/globals.css`.** Verificá: `grep -rnE "#[0-9a-fA-F]{6}" app components`
2. **`isRunnable()`** en `lib/contract/scrapers.ts` es la única autoridad sobre si un
   scraper se puede ejecutar (RF-CAT-02). No compares `health` a mano.
3. **Precio por 1.000 registros**, no por registro (§12.3).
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
npm start      # puerto 3002
```

Un build verde no prueba que renderice: los errores de frontera servidor/cliente
salen recién en runtime. Si pasás datos a un componente `'use client'`, probalo
corriendo y mirá el log del server, no solo el código HTTP.
