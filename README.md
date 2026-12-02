# AS Lab (AUTOScraping Lab)

Frontend de **AUTOScraping Platform v3** — el `platform-web` de la épica EP-7,
renombrado a AS Lab.

Catálogo de scrapers con salud verificada, corridas a demanda y cobro por registro
obtenido.

## Arrancar

```bash
npm install
cp .env.example .env.local   # dejar AS_LAB_USE_FIXTURES=1 mientras no haya API
npm run dev                  # http://localhost:3002
```

## Estado

El backend (API v2, épica EP-5) **todavía no existe**. El BFF sirve fixtures con
los scrapers reales y su salud real de la auditoría del 18/11/2026. Lo que no se
puede hacer sin backend falla diciéndolo, no lo simula.

Para apuntar a la API real cuando exista: `AS_LAB_API_URL` y `AS_LAB_API_KEY` en el
entorno del servidor, y `AS_LAB_USE_FIXTURES=0`. No se toca ningún componente.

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
lib/api/server.ts            única puerta a la API v2 (server-only)
lib/contract/                schemas Zod del contrato §10.2
components/ui/primitives.tsx primitivas, construidas solo sobre tokens
components/brand/            firmas visuales de autoscraping.com
CLAUDE.md                    reglas del repo
docs/superpowers/specs/      documento de diseño
.claude/agents/              as-lab-design y as-lab-dev
```

Más contexto en `CLAUDE.md`.
