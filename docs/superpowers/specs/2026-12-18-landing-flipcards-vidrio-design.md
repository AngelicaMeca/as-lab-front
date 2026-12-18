# Las tres cards de principios de la landing: FlipCard de vidrio

Diseño corto · 2026-12-18 · EP-7 / RF-WEB-01 · estado: **aprobado**

Toca un solo repo: `D:\as-lab-front`. Una sola sección de una sola página.

---

## 1. Para qué, y por qué

Los tres principios del doc §1.2 — **Catálogo honesto**, **Corridas a demanda**,
**API y agentes primero** — son el argumento de la landing, y hoy se presentan
sin ninguna superficie: azulejo violeta + `h2` + `p` sueltos sobre el fondo
(`app/[lang]/(site)/page.tsx`, sección "Principios"). Al lado, las cards de
scrapers destacados sí son vidrio. La sección que lleva el mensaje es la más
pobre de la página.

El pedido del PO: convertirlas en FlipCards de React Bits (flip, tilt, glare,
drag con spring), hechas con el vidrio que ya usa el proyecto, y **sacar la
iconografía actual** (`ShieldCheck`, `Zap`, `BookOpen` de lucide dentro de
`IconTile`), reemplazada por íconos 3D glass.

## 2. Objetivos

1. Las tres cards son paneles de vidrio del hilo de AUTOScraping, no del CSS que
   trae el componente.
2. Giran: adelante ícono + título + gancho, atrás el cuerpo completo del
   principio.
3. Tilt hacia el cursor, brillo que lo sigue, y el ícono con parallax contra el
   tilt — eso es lo que las hace leer como 3D y no como calcomanía.
4. La iconografía actual desaparece de esta sección.

## 3. No-objetivos

- No se toca `IconTile` ni `.brand-tile`: siguen en uso en otras pantallas.
- No se tocan las cards de scrapers destacados ni el hero.
- No se toca la zona app. Esto es vidrio de zona pública.

## 4. Anti-objetivos

Lo que haría fracasar esto aunque funcione:

- **Que el argumento quede detrás de un gesto.** Si para saber qué es "catálogo
  honesto" hay que adivinar que la card gira, la sección comunica menos que hoy.
  Por eso la cara de adelante lleva un gancho legible y hay un indicio visible
  de que gira.
- **Un material distinto al de al lado.** Un vidrio con su propio violeta, su
  propio radio y su propia luz, a 4 cm de las cards de scrapers, se lee como
  pegado de otra página.
- **Que en touch no haya nada.** Sin hover no hay tilt ni glare; si el diseño
  depende de ellos, en teléfono queda una card muerta.

## 5. Restricciones

Del repo, no negociables:

| | |
|---|---|
| Regla 1 de CLAUDE.md | ningún hex de 6 dígitos fuera de `app/globals.css`, verificado con `grep -rnE "#[0-9a-fA-F]{6}" app components`. FlipCard trae `#1c1c1e`, `#f5f5f5`, `#000000` por defecto y un `.css` propio lleno de ellos |
| Convención de vendorizado | `components/vendor/<nombre>/`, como `ghost-fibers` y `heatwave`: se saca el `import './X.css'` (el CSS va a `globals.css`, única hoja del proyecto), se sacan los hex, y se anota cada desvío del original arriba del archivo |
| RNF-USA-02 | el color nunca es el único portador de información |
| WCAG 1.4.3 | el bisel de `.glass-edge` ya está calibrado corto justamente para no levantar la luminancia del fondo del texto. No subirlo |
| Tailwind 4 CSS-first | tokens en `globals.css`, nada de config JS |

Y una técnica: **`motion` no está instalado.** Es la única dependencia nueva.

## 6. Approaches

Lo que estaba en juego era **cómo se hacen los íconos 3D glass**:

**A — Vidrio propio, CSS + SVG.** Prisma de vidrio real (`backdrop-filter`,
bisel, dispersión) con un glifo fino adentro, con parallax contra el tilt.
Sale de los tokens, anda en claro y oscuro, pesa 0 KB, es el mismo material que
las cards de al lado. Límite: geometría simple.

**B — Renders 3D como assets.** PNG/WebP con alfa, generados con Higgsfield y
recortados. Se ve más rico. A cambio: ~40-80 KB cada uno, color fijo que no
sigue los tokens ni el tema, y tres archivos que mantener.

**C — Los dos:** render como cuerpo, vidrio CSS como azulejo.

**Elegida: A.** No por barata. El hilo de diseño de este repo es un material
coherente, y un render con su propio violeta y su propia luz se pelea con el
bisel y la dispersión de las cards vecinas. Además el parallax contra el tilt
solo existe si el ícono es DOM, y ese es el efecto que hace que se sienta 3D.

## 7. Qué se construye

**Vendorizado.** `components/vendor/flip-card/flip-card.jsx`, el original de
React Bits con tres desvíos anotados arriba: sin `import './FlipCard.css'` (las
clases van a `globals.css`), `background`/`color`/`shadowColor` por defecto
pasan a `transparent`/`inherit`/`rgb(0, 0, 0)` para no dejar hex, y el `width`
fijo pasa a poder ser `'100%'` para que entre en la grilla. Shaders no hay;
springs, gestos y el corte por `prefers-reduced-motion` quedan intactos.

**CSS.** Las clases `.flip-card*` entran a `globals.css` dentro del bloque de
vidrio, apoyadas en lo que ya existe: `.glass-edge` para bisel, espesor y
dispersión; `.glass-clear` para el `backdrop-filter`; `--card-glass-*` para la
calibración que `.public-glass` ya define para la landing. La cara de atrás
lleva un punto más de opacidad que la de adelante, para que el cuerpo se lea
limpio.

**Íconos.** `components/site/glass-glyph.tsx`: azulejo de vidrio con un glifo
SVG adentro, tres variantes (escudo, rayo, terminal), dibujadas a mano con
`currentColor` y trazo fino. Recibe el desfase del tilt para el parallax. No usa
lucide.

**La sección.** En `app/[lang]/(site)/page.tsx`, `principles.map` pasa a
renderizar un componente cliente nuevo, `components/site/principle-cards.tsx`,
que arma las tres FlipCards. La página sigue siendo servidor: le pasa los textos
ya resueltos del diccionario, no el diccionario entero.

**Copy.** La cara de adelante necesita un gancho corto que hoy no existe en el
diccionario; el cuerpo largo sí existe y se va al dorso. Los tres ganchos, en es
y en, **los escribo yo y quedan marcados como decisión del builder**: es copy
visible de la landing y es lo primero que conviene que el PO revise.

## 8. Comportamiento

| Situación | Qué pasa |
|---|---|
| Reposo | vidrio translúcido con el campo de la landing desenfocado detrás, bisel arriba, dejo rosa de un lado y azul del otro, resplandor violeta apoyado abajo |
| Hover | la card se inclina hacia el cursor (máx. 12°), el brillo lo sigue, el ícono se atrasa medio grado |
| Click | gira al dorso con spring |
| Drag | gira con la mano y al soltar cae a la cara más cercana, con la velocidad del flick |
| Touch | sin tilt ni glare. Tap y gira |
| Teclado | llega con Tab, gira con Enter o Espacio, `aria-pressed` lleva la cara |
| `prefers-reduced-motion` | no gira: cross-fade entre caras, que el componente ya trae |
| Indicio de giro | un signo discreto abajo a la derecha, visible en reposo. No es color solo: es forma (RNF-USA-02) |

## 9. Qué queda a criterio de quien construye

- El glifo exacto de cada variante y su grosor de trazo.
- El radio y la altura de las cards, mientras rimen con las de scrapers.
- Dónde exactamente se apoya el indicio de giro.
- El texto de los tres ganchos (ver §7), marcado para revisión.

## 10. Verificación

- `npx tsc --noEmit` y `npm run build`.
- `grep -rnE "#[0-9a-fA-F]{6}" app components` sin resultados nuevos.
- La landing corriendo en `:3002`, en los dos idiomas, mirada de verdad: el
  build verde no prueba que renderice, y acá hay frontera servidor/cliente.
- Revisión de `as-lab-design` sobre lo visual.
