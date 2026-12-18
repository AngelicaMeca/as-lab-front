# Las tres cards de principios como FlipCard de vidrio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convertir los tres principios de la landing en FlipCards de vidrio que giran, se inclinan hacia el cursor y llevan un ícono 3D glass propio, sacando la iconografía lucide actual.

**Architecture:** Se vendoriza FlipCard de React Bits siguiendo la convención ya establecida del repo (`ghost-fibers`, `heatwave`): el CSS va a `globals.css`, los hex salen, cada desvío queda anotado. Las dos caras de la card llevan la clase `surface-card`, de modo que usan **la receta de vidrio que ya existe** en vez de una segunda. El ícono de vidrio es DOM (CSS + SVG) y hace parallax leyendo las custom properties que el propio componente ya publica.

**Tech Stack:** Next 16 (App Router) · React 19 · Tailwind 4 CSS-first · `motion` (nueva) · SVG a mano.

**Spec:** `docs/superpowers/specs/2026-12-18-landing-flipcards-vidrio-design.md`

## Global Constraints

- **Ningún hex de 6 dígitos fuera de `app/globals.css`.** Se verifica con `grep -rnE "#[0-9a-fA-F]{6}" app components`. Notación `rgb()` sí está permitida: es lo que hizo `ghost-fibers`.
- **`app/globals.css` es la única hoja de estilos del proyecto.** Ningún `import './algo.css'`.
- **La receta del vidrio vive en un solo lugar:** `.surface-card` bajo `[data-zone='app']` y `.public-glass`. No se escribe un segundo `box-shadow` de vidrio. Lo que cambia por uso son los tokens `--card-*`.
- **El color nunca es el único portador de información** (RNF-USA-02).
- **No se toca el derrame del bisel de `.glass-edge`.** Está acortado a `inset 0 5px 7px -6px` + 38% para no romper WCAG 1.4.3 sobre el violeta crudo de marca; subirlo baja el texto blanco a 3,79:1.
- **TypeScript estricto.** Un `.jsx` vendorizado necesita su `.d.ts`, como `ghost-fibers.d.ts`.
- **Los diccionarios `es.ts` y `en.ts` tienen que tener la misma forma.** `tsc` lo verifica.
- **Zona pública solamente.** `.public-glass` ya calibra los tokens de esta página; la zona app no se toca.

### Sobre tests

**Este repo no tiene runner de tests.** No hay `vitest`, `jest` ni script `test` en `package.json`, y agregarlos no es parte de esto. Las compuertas de verificación del proyecto son las de `CLAUDE.md`, y son las que usan los pasos de abajo:

```bash
npx tsc --noEmit
npm run build
grep -rnE "#[0-9a-fA-F]{6}" app components     # sin resultados
npm run dev                                     # :3002, y MIRARLO
```

Un build verde no prueba que renderice: `PrincipleCards` es `'use client'` y recibe datos de un componente servidor. Los errores de frontera salen en runtime, en el log del server, no en el build.

## Review Focus

Cinco cosas que el diseño implica, que ninguna compuerta de build detecta, y que le van a pasar a una persona de verdad:

1. **`prefers-reduced-motion: reduce`** — no debe girar nada: cross-fade entre caras (`data-fade` del componente). Con la preferencia activa `rotorStyle` queda `undefined` y `--fc-gx`/`--fc-gy` no existen: el parallax del ícono tiene que caer a su valor de reposo, no a `0`. → Task 3 y Task 5.
2. **Touch** — sin hover no hay tilt ni glare, y el drag horizontal no puede comerse el scroll vertical de la página. El componente pone `touch-action: pan-y` para `axis='y'`: hay que conservarlo. → Task 2.
3. **Motor sin `backdrop-filter`** — todo el vidrio del repo está dentro de un `@supports`. Las caras tienen que quedar legibles igual, con el relleno opaco de `surface-card`, no transparentes sobre el campo. → Task 2.
4. **Foco de teclado sobre vidrio** — el `:focus-visible` del original sale de `var(--fc-ink)`, que acá pasa a `inherit`. Hay que fijarlo al token de foco del proyecto y comprobar que se vea contra el vidrio (WCAG 2.4.7 y 1.4.11 le piden 3:1 al anillo). → Task 2.
5. **Copy largo en viewport angosto** — el cuerpo en español es más largo que en inglés y la cara lleva `overflow: hidden`: a 320px el texto del dorso no puede quedar cortado. → Task 2 y Task 5.

---

### Task 1: FlipCard vendorizado y la dependencia

**Files:**
- Modify: `package.json`
- Create: `components/vendor/flip-card/flip-card.jsx`
- Create: `components/vendor/flip-card/flip-card.d.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `export default function FlipCard(props)`. Props que usan las tareas siguientes: `front`, `back` (ReactNode), `axis` (`'y'`), `width`, `height` (`number | string`), `radius` (`number | string`), `background`, `color`, `shadowColor` (string), `className`, `ariaLabel`, `tiltMax`, `glareOpacity`, `hoverScale`, `stiffness`, `damping`.

- [ ] **Step 1: Instalar `motion`**

```bash
npm install motion
```

- [ ] **Step 2: Copiar el original a `components/vendor/flip-card/flip-card.jsx`**

El fuente completo está en el spec que acompaña este plan. Copiarlo tal cual, y recién después aplicar los desvíos del paso 3.

- [ ] **Step 3: Aplicar los cuatro desvíos y anotarlos arriba del archivo**

El bloque de comentario arriba sigue el formato de `components/vendor/ghost-fibers/ghost-fibers.jsx`: qué es, de dónde salió, que no se refactoriza, y la lista numerada de cambios con el porqué de cada uno.

1. Sacar `import './FlipCard.css';`. Las clases van a `app/globals.css` (Task 2).
2. Defaults de color: `background = 'transparent'`, `color = 'inherit'`, `shadowColor = 'rgb(0, 0, 0)'`. Son tres hex de 6 dígitos y la regla 1 del repo los prohíbe acá. Además el relleno real lo pone `surface-card`: un `background` propio taparía el vidrio del proyecto.
3. `width`, `height` y `radius` pasan a aceptar `number | string`. Hoy el componente hace `` `${width}px` ``, lo que fija la card en 300×400 y la saca de la grilla. Helper local: una función que devuelve el valor tal cual si ya es string, y le agrega `px` si es número. Se aplica a las tres.
4. Nada más. Springs, gestos, captura de puntero, el cálculo de velocidad del flick y el corte por `prefers-reduced-motion` quedan intactos.

- [ ] **Step 4: Escribir `flip-card.d.ts`**

Declaración del módulo con la firma de props de arriba, al estilo de `components/vendor/ghost-fibers/ghost-fibers.d.ts`. `width`/`height`/`radius` tipados `number | string`.

- [ ] **Step 5: Verificar**

```bash
npx tsc --noEmit
grep -rnE "#[0-9a-fA-F]{6}" app components
```
Esperado: `tsc` sin errores; el grep sin resultados.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json components/vendor/flip-card
git commit -m "chore(vendor): vendorizar FlipCard de React Bits (RF-WEB-01)"
```

---

### Task 2: El vidrio de la FlipCard en globals.css

**Files:**
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `FlipCard` de Task 1 (los nombres de clase que emite: `.flip-card`, `.flip-card__shadow`, `.flip-card__rotor`, `.flip-card__face`, `.flip-card__face--front`, `.flip-card__face--back`, `.flip-card__glare`, y los atributos `data-axis`, `data-draggable`, `data-dragging`, `data-disabled`, `data-fade`).
- Produces: la clase `.principle-card` para la raíz de cada card, y el token `--principle-card-h`.

Va en el bloque de vidrio de `globals.css`, junto a `.ghost-fibers-container` (hoy línea ~838), que es donde el archivo ya guarda el CSS de los componentes vendorizados.

- [ ] **Step 1: Portar las clases del componente, sin lo que el proyecto ya resuelve**

Del CSS original se conserva **la estructura 3D**: `position`, `inset`, `transform-style: preserve-3d`, `backface-visibility`, la rotación de la cara de atrás por eje, `touch-action` por eje (`pan-y` en `y`, `pan-x` en `x` — ver Review Focus 2), los cursores `grab`/`grabbing`, `user-select: none`, y el bloque `[data-fade]` del reduced-motion.

Se **descarta** `.flip-card__face::after`: es un bisel de `light-dark()` con `#ffffff14` adentro, y `surface-card` ya trae el suyo calibrado. Dos biseles encimados suman luz justo sobre la banda del texto, que es lo que WCAG 1.4.3 ya obligó a acortar una vez.

Se **descarta** el `background`/`color` de `.flip-card__face`: lo pone `surface-card`.

- [ ] **Step 2: Reescribir el foco con el token del proyecto**

El original usa `color-mix(in srgb, var(--fc-ink) 46%, transparent)`, y `--fc-ink` ahora es `inherit`. Reemplazar por `outline: 2px solid var(--focus-ring)` con `outline-offset: 3px`, que es el anillo del resto de la app.

Comprobar el contraste del anillo contra el vidrio de la landing y dejarlo anotado en el CSS, como hace el resto del archivo. Si no llega a 3:1, el patrón que ya usa `.brand-surface` es declarar un `--focus-ring` local.

- [ ] **Step 3: Agregar `.principle-card`, que es lo que hace que sea vidrio del proyecto**

```css
.principle-card .flip-card__face {
  border-radius: inherit;
  overflow: hidden;
}

/* El dorso lleva el texto largo: un punto mas de cuerpo para que se lea
   limpio. Se mueve el TOKEN, no el box-shadow: la receta es una sola. */
.principle-card .flip-card__face--back {
  --card-glass-fill: 86%;
}
```

La altura sale de un token con media queries, no de un número fijo:

```css
.public-glass { --principle-card-h: 23rem; }
@media (min-width: 640px) { .public-glass { --principle-card-h: 21rem; } }
```

El valor de 320px es el más alto a propósito: una sola columna, el cuerpo en español completo, y `overflow: hidden` en la cara (Review Focus 5). Verificar el número real contra el texto, no asumirlo.

- [ ] **Step 4: Verificar que el vidrio sobrevive sin `backdrop-filter`**

`surface-card` ya tiene su `@supports`. Confirmar que fuera de él la cara queda con relleno opaco y no transparente (Review Focus 3). Probar forzando: comentar el `@supports` localmente, mirar, descomentar.

- [ ] **Step 5: Verificar**

```bash
grep -rnE "#[0-9a-fA-F]{6}" app/globals.css | grep -i flip
npm run build
```
Esperado: el grep sin resultados dentro de las reglas nuevas (los hex preexistentes de `globals.css` están permitidos, pero estas reglas no necesitan ninguno); build verde.

- [ ] **Step 6: Commit**

```bash
git add app/globals.css
git commit -m "feat(landing): vidrio de las FlipCards sobre la receta de surface-card (RF-WEB-01)"
```

---

### Task 3: El ícono de vidrio

**Files:**
- Create: `components/site/glass-glyph.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: los tokens `--fc-gx` / `--fc-gy` que `FlipCard` publica en `.flip-card__rotor`.
- Produces:
  ```ts
  export type GlassGlyphName = 'shield' | 'bolt' | 'brackets';
  export function GlassGlyph(props: { name: GlassGlyphName; className?: string }): React.ReactElement;
  ```

- [ ] **Step 1: Escribir `GlassGlyph`**

Componente de presentación, sin estado, **sin `'use client'`** (no tiene interactividad propia: el parallax es CSS). `aria-hidden` en la raíz: el significado lo lleva el título de la card, no el ícono.

Estructura:

```
<span class="glass-glyph" aria-hidden>
  <span class="glass-glyph__body" />     ← el prisma de vidrio
  <svg class="glass-glyph__mark"> … </svg>  ← el glifo, stroke currentColor
</span>
```

Los tres glifos van dibujados a mano en SVG, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.25"`, `stroke-linecap="round"`, `viewBox="0 0 24 24"`. **No se importa nada de lucide.** Trazo fino a propósito: el peso visual lo lleva el vidrio, no la línea.

- `shield` → escudo con un tilde adentro (Catálogo honesto)
- `bolt` → rayo (Corridas a demanda)
- `brackets` → dos llaves con un cursor entre medio (API y agentes)

- [ ] **Step 2: El prisma, en `globals.css`**

Mismo bloque de vidrio. El cuerpo se apoya en lo que ya existe — `glass-clear` da el `backdrop-filter` y `glass-edge` el bisel, el espesor y la dispersión — y agrega solo lo suyo: tamaño (`3.5rem`), radio, y un reflejo especular corto arriba a la izquierda que es lo que lo despega del plano.

**Sin relleno violeta.** Eso era `.brand-tile`, que es justamente la iconografía que el PO sacó.

- [ ] **Step 3: El parallax, sin tocar el componente vendorizado**

Este es el punto del ícono. `FlipCard` publica la posición del cursor normalizada como `--fc-gx` / `--fc-gy` (0% a 100%) en `.flip-card__rotor`, para su propio glare. El glifo las lee y se desplaza contra el tilt:

```css
.glass-glyph__mark {
  transform: translate3d(
    calc((var(--fc-gx, 50%) - 50%) * var(--glass-glyph-parallax)),
    calc((var(--fc-gy, 50%) - 50%) * var(--glass-glyph-parallax)),
    0
  );
}
```

Con `--glass-glyph-parallax: 0.28`. El `50%` del fallback es lo que hace que bajo `prefers-reduced-motion` — donde el componente no aplica `rotorStyle` y las variables no existen — el glifo quede centrado y quieto, no desplazado a una esquina (Review Focus 1). Verificarlo con la preferencia activa, no deducirlo.

El cuerpo del prisma **no** se mueve: el desfase entre el glifo y su contenedor es el efecto.

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit
grep -rnE "#[0-9a-fA-F]{6}" app components
```

- [ ] **Step 5: Commit**

```bash
git add components/site/glass-glyph.tsx app/globals.css
git commit -m "feat(landing): icono de vidrio con parallax, sin la iconografia violeta (RF-WEB-01)"
```

---

### Task 4: El copy nuevo

**Files:**
- Modify: `lib/i18n/dictionaries/es.ts`
- Modify: `lib/i18n/dictionaries/en.ts`

**Interfaces:**
- Produces: `t.landing.principles[i].hook` (string) y `t.landing.flipHint` (string).

- [ ] **Step 1: Agregar `hook` a los tres principios, en los dos diccionarios**

`hook` es la línea corta de la cara de adelante. El `body` que ya existe no se toca: se va al dorso. Reglas del gancho: una línea, sin punto final, y que **no repita el título**.

Propuesta, marcada en el plan como decisión del builder para que el PO la revise (§7 del spec):

| | es | en |
|---|---|---|
| Catálogo honesto | `Si se rompe, te lo decimos` | `If it breaks, we say so` |
| Corridas a demanda | `Nada precalculado, todo tuyo` | `Nothing precomputed, all yours` |
| API y agentes primero | `Todo lo que ves, por API y MCP` | `Everything here, over API and MCP` |

- [ ] **Step 2: Agregar `flipHint`**

El texto del indicio de giro: `'Girar'` / `'Flip'`. Lo usan dos cosas, y por eso es una sola cadena: el rótulo visible abajo a la derecha y el `aria-label` de la card.

- [ ] **Step 3: Verificar que las dos formas coinciden**

```bash
npx tsc --noEmit
```
Esperado: sin errores. Si falta `hook` en uno de los dos diccionarios, `tsc` lo marca acá — es la razón de que este paso exista.

- [ ] **Step 4: Commit**

```bash
git add lib/i18n/dictionaries/es.ts lib/i18n/dictionaries/en.ts
git commit -m "feat(i18n): gancho y rotulo de giro para las cards de principios (RF-WEB-01)"
```

---

### Task 5: Las tres cards en la landing

**Files:**
- Create: `components/site/principle-cards.tsx`
- Modify: `app/[lang]/(site)/page.tsx`

**Interfaces:**
- Consumes: `FlipCard` (Task 1), `.principle-card` y `--principle-card-h` (Task 2), `GlassGlyph` / `GlassGlyphName` (Task 3), `t.landing.principles[i].hook` y `t.landing.flipHint` (Task 4).
- Produces:
  ```ts
  export type Principle = { title: string; hook: string; body: string };
  export function PrincipleCards(props: { principles: Principle[]; flipHint: string }): React.ReactElement;
  ```

- [ ] **Step 1: Escribir `PrincipleCards`**

`'use client'` — FlipCard trae hooks y gestos.

**Solo recibe strings.** No el diccionario entero ni funciones: nada de eso cruza la frontera servidor/cliente, y pasarlo es exactamente el error que el build no detecta.

El glifo se asigna por índice, igual que hoy hace `principleIcons` en la página:

```ts
const GLYPHS = ['shield', 'bolt', 'brackets'] as const satisfies readonly GlassGlyphName[];
```

Cada card es un `FlipCard` con `axis="y"`, `width="100%"`, `height="var(--principle-card-h)"`, `radius="var(--card-glass-radius, 1.25rem)"`, `className="principle-card"`, `ariaLabel={`${p.title} — ${flipHint}`}`, y los valores de movimiento del spec: `tiltMax={12}`, `hoverScale={1.03}`, `stiffness={170}`, `damping={20}`, `glareOpacity={0.22}`.

- `front`: `surface-card` + `<GlassGlyph>` arriba, `h2` con el título, el gancho, y abajo a la derecha el indicio: el rótulo `flipHint` junto a un SVG de flecha curva dibujado acá mismo. **Texto y forma, no color** (RNF-USA-02).
- `back`: `surface-card` + el `body` completo.

El `h2` va en la cara de adelante y no se duplica en el dorso: dos `h2` con el mismo texto por card ensucian el esquema de encabezados de la página.

- [ ] **Step 2: Reemplazar la sección de principios en la landing**

En `app/[lang]/(site)/page.tsx`:

- Borrar `const principleIcons = [ShieldCheck, Zap, BookOpen] as const` y el `.map` que arma el ícono + `h2` + `p`.
- En su lugar: `<PrincipleCards principles={t.landing.principles} flipHint={t.landing.flipHint} />`.
- Limpiar los imports que quedan sin uso: `ShieldCheck`, `Zap`, `BookOpen` y `IconTile`. **`ArrowRight` y `GradientText` siguen en uso** en el hero y en el link del catálogo: no tocarlos. `IconTile` sigue existiendo para otras pantallas; lo que se va es su uso acá.

La página sigue siendo componente servidor. No lleva `'use client'`.

- [ ] **Step 3: Verificar el build**

```bash
npx tsc --noEmit && npm run build
grep -rnE "#[0-9a-fA-F]{6}" app components
```

- [ ] **Step 4: Correrlo y MIRARLO**

```bash
npm run dev    # :3002
```

Esto no es opcional ni es el paso 3 otra vez. Hay una frontera servidor/cliente nueva y los errores de serialización salen acá, en el log del server, con HTTP 200 en la mano.

Recorrer, en `/es` y en `/en`:

| | Qué tiene que pasar |
|---|---|
| Reposo | tres cards de vidrio, misma altura, mismo material que las de scrapers de abajo |
| Hover | se inclina hacia el cursor, el brillo lo sigue, el glifo se atrasa dentro del prisma |
| Click | gira y se lee el cuerpo completo |
| Drag | gira con la mano; al soltar cae a la cara más cercana |
| Tab | llega a las tres, el anillo de foco se ve sobre el vidrio |
| Enter / Espacio | gira |
| 320px de ancho | el cuerpo del dorso entero, sin cortar (Review Focus 5) |
| `prefers-reduced-motion` | no gira: cross-fade. El glifo queda centrado y quieto (Review Focus 1) |
| Log del server | sin errores de frontera |

Para reduced motion, DevTools → Rendering → Emulate CSS prefers-reduced-motion.

- [ ] **Step 5: Commit**

```bash
git add components/site/principle-cards.tsx "app/[lang]/(site)/page.tsx"
git commit -m "feat(landing): principios como FlipCards de vidrio con icono 3D (RF-WEB-01)"
```

---

### Task 6: Revisión de diseño

**Files:** los que la revisión señale.

- [ ] **Step 1: Pasarle lo visual a `as-lab-design`**

Es el custodio del hilo de diseño de autoscraping.com y `CLAUDE.md` lo pide para cualquier cosa visible. Darle: el spec, los archivos tocados, y las tres preguntas que importan — si el material rima con las cards de scrapers, si el prisma sin violeta sigue leyéndose como AUTOScraping, y si el gancho de adelante alcanza para que la card comunique sin girar.

- [ ] **Step 2: Aplicar lo que corresponda y commitear**

Lo que no se aplique, decirlo con el motivo.

---

## Lo que queda a criterio de quien construye

- El dibujo exacto de los tres glifos y el grosor final del trazo.
- El valor de `--glass-glyph-parallax` y de `--principle-card-h`: los del plan son puntos de partida, se ajustan mirando.
- Dónde apoya exactamente el indicio de giro.
- El texto de los tres ganchos (Task 4, Step 1), marcado para revisión del PO.
