import Link from 'next/link';
import { AlertTriangle, ArrowRight, BookOpen, ShieldCheck, Zap } from 'lucide-react';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getScrapers } from '@/lib/api/server';
import { AsLabApiError } from '@/lib/contract/errors';
import { isRunnable, type ScraperSummary } from '@/lib/contract/scrapers';
import { GradientText, IconTile } from '@/components/brand/brand';
import { ButtonLink, Callout, CalloutIcon } from '@/components/ui/primitives';
import { ScraperCard } from '@/components/catalog/scraper-card';
import { LandingFibers } from '@/components/site/landing-fibers';
import { TiltCard } from '@/components/ui/tilt-card';
import FoldText from '@/components/vendor/fold-text/fold-text';
import DepthCarousel from '@/components/vendor/depth-carousel/depth-carousel';

/* ============================================================================
   LANDING — RF-WEB-01
   ----------------------------------------------------------------------------
   Doc §5.3: del aterrizaje al formulario de ejecucion en ≤ 2 clics. Esta
   pagina gasta el primero. Por eso el CTA principal es "Ver el catalogo" y no
   "Crear cuenta": el catalogo es publico (RF-CAT-04) y es el argumento de
   venta. Pedir el registro antes de mostrar el producto gasta un clic en algo
   que no convence a nadie.

   Los scrapers destacados son los sanos de verdad, ordenados por el servidor.
   Si algun dia los tres primeros estan rotos, la landing lo va a mostrar: eso
   es el principio de "catalogo honesto" aplicado a nuestra propia vidriera.
   ========================================================================= */

const principleIcons = [ShieldCheck, Zap, BookOpen] as const;

export default async function LandingPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);

  // El catalogo caido NO puede tumbar la home publica.
  //
  // Antes esto era un `await getScrapers()` pelado. Cuando la API no contesta,
  // `v1()` tira `AsLabApiError` con 503, nadie lo agarraba, no hay `error.tsx`
  // en el grupo, y Next devolvia 500 con la pagina EN BLANCO: ni el titular,
  // ni los principios, ni el CTA. Todo eso es estatico y no necesita catalogo.
  //
  // Es el peor lugar posible para un 500: es la puerta de entrada publica, y
  // basta con que se corte el tunel SSH. Ahora el catalogo alimenta tres cosas
  // (el conteo del hero, la bajada de destacados y las tres cards) y son esas
  // tres las que degradan; el resto de la pagina sigue entera.
  let scrapers: ScraperSummary[] = [];
  let catalogDown = false;

  try {
    ({ data: scrapers } = await getScrapers());
  } catch (err) {
    const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
    console.error(`[landing] no se pudo leer el catalogo (${code})`);
    catalogDown = true;
  }

  // "N scrapers verificados" solo se puede decir si la API reporta salud. Con
  // la v1 no hay verificacion, asi que se cuenta lo unico que es cierto: los
  // que estan publicados y se pueden correr.
  const verifiedKnown = scrapers.some((s) => s.health_source === 'verified');

  /* TRES tarjetas, UNA por sitio. El 29/12/2026 esto se cambio por la
     biblioteca entera y se volvio atras el mismo dia: la landing muestra una
     vidriera y el catalogo completo vive en su propia pagina.

     El uno-por-sitio no es capricho: agoda tiene tres scrapers y el catalogo
     viene agrupado, asi que los tres primeros ejecutables eran del mismo
     dominio. Una vidriera que repite la misma empresa no respalda el
     "47 scrapers en 20 sitios" de al lado. */
  const pool = verifiedKnown
    ? scrapers.filter((s) => s.health === 'healthy')
    : scrapers.filter(isRunnable);
  const sitiosVistos = new Set<string>();
  const featured = pool
    .filter((s) => {
      const sitio = s.domain.replace(/^www\./, '').toLowerCase();
      if (sitiosVistos.has(sitio)) return false;
      sitiosVistos.add(sitio);
      return true;
    })
    .slice(0, 3);
  const count = verifiedKnown
    ? scrapers.filter((s) => s.health === 'healthy').length
    : scrapers.filter(isRunnable).length;

  return (
    /* `public-glass` declara la calibracion del vidrio de esta pagina (ver
       app/globals.css); `public-field` es la luz que ese vidrio desenfoca.

       Va ACA y no en el layout publico por historia, no por diseno: el layout
       tambien envuelve al `login`, que ANTES se quedaba a proposito sin campo
       detras. Desde el 29/12/2026 el login tambien lo lleva, asi que las tres
       paginas publicas (landing, catalogo y login) repiten estas mismas tres
       capas. Cuando alguien toque esto de nuevo, el movimiento correcto es
       subirlas al layout y borrarlas de las tres; no se hizo hoy para no
       meter un refactor de layout en un cambio visual.

       Posicionado `absolute` dentro de este envoltorio y NO `fixed`: asi el
       campo mide todo el documento y scrollea con las cards. Con `fixed`, el
       vidrio desenfoca un fondo que no se mueve con el, y el material se lee
       como calcomania. */
    <div className="public-glass relative">
      <div className="public-field" aria-hidden />
      <LandingFibers />

      <div className="relative z-10">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-10 sm:pt-16">
          {/* Sin la pastilla "AUTOSCRAPING LAB" que iba aca: el titular arranca
              la pagina. `t.landing.eyebrow` sigue en el diccionario por si
              vuelve. */}
          {/* El titular se despliega. `FoldText` recibe un STRING, no hijos,
              asi que son dos instancias: la frase y su acento con degrade.
              El `delay` de la segunda es el cambio 2 del vendorizado y hace
              que sea UNA sola ola cruzando el titulo y no dos en paralelo.

              `fontSize` y `fontWeight` en 'inherit': manda el h1, que ya
              tiene la escala responsive del sistema.

              `hoverRefold`: las letras cerca del cursor se pliegan un poco y
              vuelven solas cuando pasa. Es lo unico de este componente que
              sigue vivo despues de la entrada, asi que el titular reacciona
              en vez de quedarse quieto. Se apaga solo con
              `prefers-reduced-motion`. */}
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-[var(--text-strong)] sm:text-5xl lg:text-6xl">
            <FoldText
              text={t.landing.title}
              splitBy="char"
              hinge="top"
              foldStyle="paper"
              foldAngle={88}
              duration={0.55}
              stagger={0.022}
              ease="power3.out"
              perspective={900}
              creaseShading={0.45}
              hoverRefold
              refoldRadius={150}
              refoldAngle={38}
              fontSize="inherit"
              fontWeight="inherit"
            />{' '}
            {/* `font-display font-normal italic`: la cursiva y la familia
                se heredan hasta cada letra que parte `FoldText`, que no toca
                ni `font-family` ni `font-style`. `font-normal` es
                obligatorio y no estetico: el `h1` es `font-bold` y esta
                familia no tiene bold, asi que heredarlo le pide al
                navegador una negrita sintetica.

                `tracking-normal` por la misma razon: el `h1` lleva
                `tracking-tight`, que es el ajuste optico de Inter en bold y
                a tamano grande. Una cursiva serif ya viene con sus letras
                inclinadas una contra otra; restarle espacio ademas las
                empasta. `.fold-text` hereda el `letter-spacing`, asi que
                alcanza con ponerlo aca. */}
            <GradientText className="font-display font-normal italic tracking-normal">
              <FoldText
                text={t.landing.titleAccent}
                splitBy="char"
                hinge="top"
                foldStyle="paper"
                foldAngle={88}
                duration={0.55}
                stagger={0.022}
                ease="power3.out"
                perspective={900}
                creaseShading={0.45}
                delay={0.38}
                hoverRefold
                refoldRadius={150}
                refoldAngle={38}
                fontSize="inherit"
                fontWeight="inherit"
              />
            </GradientText>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--text)] sm:text-lg">
            {t.landing.subtitle}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            {/* Al catalogo PUBLICO. Este CTA dice "Ver el catalogo" igual que
                el de la seccion de abajo, asi que mandarlo a `/app/scrapers`
                era la misma puerta equivocada, dos veces en la misma pagina.

                `ButtonLink` y no `brand-tile` a mano: la receta del boton de
                marca vive en la primitiva (regla dura 2). Lo que habia aca
                replicaba el gradiente y el hover pero se perdia el
                `active:scale` y la transicion, asi que se comportaba distinto
                del resto de los botones de marca del producto. */}
            <ButtonLink href={`/${lang}/scrapers`} variant="brand" size="lg">
              {t.landing.ctaCatalog}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>

            {/* Con el catalogo caido `count` es 0, y "0 scrapers publicados en
                el catalogo" seria mentira: no es que no haya, es que no se
                pudo preguntar. Se omite el conteo y el aviso lo da la seccion
                de destacados, una sola vez. El CTA se queda: el catalogo tiene
                su propio estado de error y es mejor destino que nada. */}
            {!catalogDown && (
              <span className="text-sm text-[var(--text-muted)]">
                {verifiedKnown
                  ? lang === 'es'
                    ? `${count} scrapers verificados en el catálogo`
                    : `${count} verified scrapers in the catalog`
                  : lang === 'es'
                    ? `${count} scrapers publicados en el catálogo`
                    : `${count} scrapers published in the catalog`}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* ── Principios (doc §1.2) ────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        {/* Los tres principios apilados en profundidad: uno al frente y los
            otros dos atras, girados sobre su eje, oscurecidos y
            desenfocados segun se alejan.

            `DepthCarousel` es CLIENTE y esta pagina es servidor. El
            contenido de cada card entra por `items[].content` ya
            renderizado desde aca, asi que `IconTile` y los textos siguen
            resolviendose en el servidor; el componente del cliente solo
            los mueve. Por eso tampoco hace falta pasarle los iconos de
            lucide, que no son serializables.

            `visibleCards={3}` y no 4: hay tres principios. Con 4 el
            componente deja lugar para una cuarta card que no existe.

            `autoplay` con `loop`: sin el, dos de los tres principios se
            quedan atras hasta que alguien toque algo, y en una landing
            la mayoria no toca nada. El componente ya frena solo cuando
            el puntero esta encima o algo adentro tiene el foco. */}
        {/* Dos columnas: el deck a la izquierda y el texto que lo acompana a
            la derecha. Solo con el deck, los principios se leian de a uno y
            en el medio de la pagina, sin nada alrededor que dijera de que
            son principios ni que los conectara con lo que el producto hace.

            La columna del deck tiene ancho FIJO, y ese numero no es
            decorativo: el componente escala TODAS las cards al ancho que le
            toca, con `cardWidth + spread * 2 + 120` como el ancho en el que
            no necesita achicarlas (ver el ResizeObserver del .jsx). Con 300
            y 78 eso da 576px. Una columna mas angosta no recorta el deck:
            lo encoge entero, y con 480px las cards salian al 83% y el
            parrafo quedaba en letra chica.

            `items-center` y no `items-start`: el deck tiene alto fijo y el
            texto no, asi que apoyarlos arriba deja al deck colgando del
            primer parrafo. */}
        <div className="grid items-center gap-10 lg:grid-cols-[576px_minmax(0,1fr)] lg:gap-16">
          <div className="h-[440px]">
            <DepthCarousel
              items={t.landing.principles.map((p, i) => {
                const Icon = principleIcons[i] ?? ShieldCheck;
                return {
                  content: (
                    <>
                      <IconTile>
                        <Icon className="h-6 w-6" aria-hidden />
                      </IconTile>
                      {/* `h3` y no `h2`: el encabezado de esta seccion es el
                          de la columna de al lado. Tres `h2` dentro de una
                          seccion que ya tiene el suyo le dan al lector de
                          pantalla cuatro titulos del mismo nivel y ningun
                          orden. */}
                      <h3 className="mt-5 text-lg font-semibold text-[var(--text-strong)]">
                        {p.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{p.body}</p>
                    </>
                  ),
                };
              })}
              cardWidth={300}
              cardHeight={380}
              radius={20}
              depth={220}
              spread={78}
              tilt={22}
              perspective={1400}
              visibleCards={3}
              falloff={0.2}
              blur={6}
              tint="var(--color-brand-navy)"
              autoplay
              loop
              labels={t.landing.principlesDeck}
            />
          </div>

          {/* La columna de texto. Los tres puntos de abajo no repiten los
              principios del deck: los bajan a lo concreto, y cada uno cuelga
              de algo que el contrato ya sostiene. Van en un `dl` porque son
              pares termino/definicion, no una lista de frases sueltas. */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              {t.landing.principlesAside.eyebrow}
            </p>
            <h2 className="mt-3 text-2xl font-bold leading-tight text-[var(--text-strong)] sm:text-3xl">
              {t.landing.principlesAside.title}
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--text)]">
              {t.landing.principlesAside.body}
            </p>

            <dl className="mt-8 max-w-xl space-y-5">
              {t.landing.principlesAside.points.map((p) => (
                <div key={p.title} className="border-t border-[var(--card-glass-border)] pt-4">
                  <dt className="text-sm font-semibold text-[var(--text-strong)]">{p.title}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                    {p.body}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* ── Scrapers destacados ──────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              {t.landing.featuredTitle}
            </h2>
            {/* Este texto afirmaba "Verificados en la ultima revision de
                salud" SIEMPRE, con las tres cards de abajo mostrando el badge
                "Sin verificar". El archivo ya calculaba `verifiedKnown` unas
                lineas mas arriba justamente para no mentir en el conteo, y
                aca lo afirmaba igual. Ahora cuelga del mismo dato. Ademas
                estaba hardcodeado con ternarios, fuera del diccionario. */}
            {/* Las dos bajadas afirman algo sobre la salud de lo que hay abajo.
                Sin catalogo no hay nada abajo de lo que afirmar nada, asi que
                no se muestra ninguna: el Callout dice lo que pasa. */}
            {!catalogDown && (
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                {verifiedKnown
                  ? t.landing.featuredSubtitleVerified
                  : t.landing.featuredSubtitleUnreported}
              </p>
            )}
          </div>

          <Link
            /* Al catalogo PUBLICO, no a `/app/scrapers`. Hasta el 29/12/2026
               este boton metia a quien no tiene sesion en la zona app, que es
               exactamente lo que el pedido del jefe dice que no debe pasar. */
            href={`/${lang}/scrapers`}
            /* `--color-brand-violet-ink` y no la utilidad `text-brand-violet`.
               Esta sale del token crudo de marca, que a 14px mide 4,43:1
               INCLUSO sobre fondo casi negro: no llega al 4,5 de WCAG 1.4.3
               por su propia oscuridad, no por lo que tenga detras. El token
               "ink" existe justamente para texto y en la zona publica es un
               violeta claro. */
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-brand-violet-ink)] hover:underline"
          >
            {t.landing.ctaCatalog}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        {catalogDown ? (
          /* `warning` y no `danger`, y el motivo no es "no gastar el rojo":
             `--callout-danger-*` DERIVA de `--color-health-broken`
             (globals.css:213-215), asi que en este codigo el rojo no significa
             "error", significa "scraper roto". Un corte de nuestra propia API
             no es eso, y usarlo seria colision de significado.

             OJO, queda una incoherencia que NO decide este archivo: los demas
             "no se pudo leer X" de la zona app son `danger` (invoices:63,
             app/page:239, runs:100, scrapers:42, subscription:128). Quien hace
             clic en el CTA de aca con el catalogo caido ve rosa y despues
             rojo, por la misma causa. Hay que unificar; pendiente de EP-7.

             Lleva icono y texto, no solo color (RNF-USA-02). `max-w-2xl`
             porque a lo ancho de la seccion (1280px) dos lineas cortas se leen
             como barra de cookies y no como el lugar donde iban tres cards. */
          <Callout tone="warning" className="mt-6 max-w-2xl">
            <CalloutIcon tone="warning" icon={AlertTriangle} />
            <div>
              <p className="font-semibold">{t.landing.catalogDown}</p>
              <p className="mt-1 text-sm">{t.landing.catalogDownHint}</p>
            </div>
          </Callout>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* `TiltCard` es CLIENTE y `ScraperCard` servidor: la card entra
                como children, o sea ya renderizada. El envoltorio solo la
                inclina; no toca ni su contenido ni sus datos.

                `publico`: la ficha y el boton "Probar" tienen que quedarse en
                la zona publica. Sin esto la vidriera devuelve a /app. */}
            {featured.map((s) => (
              <TiltCard key={s.slug}>
                <ScraperCard scraper={s} t={t} lang={lang as Locale} publico />
              </TiltCard>
            ))}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
