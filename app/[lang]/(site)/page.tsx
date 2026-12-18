import Link from 'next/link';
import { ArrowRight, BookOpen, ShieldCheck, Zap } from 'lucide-react';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getScrapers } from '@/lib/api/server';
import { isRunnable } from '@/lib/contract/scrapers';
import { GradientText, IconTile } from '@/components/brand/brand';
import { ScraperCard } from '@/components/catalog/scraper-card';
import { LandingFibers } from '@/components/site/landing-fibers';
import { TiltCard } from '@/components/ui/tilt-card';
import FoldText from '@/components/vendor/fold-text/fold-text';
import DepthText from '@/components/vendor/depth-text/depth-text';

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
  const { data: scrapers } = await getScrapers();

  // "N scrapers verificados" solo se puede decir si la API reporta salud. Con
  // la v1 no hay verificacion, asi que se cuenta lo unico que es cierto: los
  // que estan publicados y se pueden correr.
  const verifiedKnown = scrapers.some((s) => s.health_source === 'verified');

  // UN scraper por sitio. Sin esto la vidriera mostraba agoda.com tres veces:
  // agoda tiene tres scrapers y el catalogo viene agrupado, asi que los tres
  // primeros ejecutables eran del mismo dominio. Una vidriera que repite la
  // misma empresa no respalda el "47 scrapers en 20 sitios" de al lado.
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

       Va ACA y no en el layout publico a proposito: el layout tambien envuelve
       al `login`, que se queda opaco porque no tiene campo detras.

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
            <GradientText>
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
            <Link
              href={`/${lang}/app/scrapers`}
              className="brand-tile inline-flex h-12 items-center gap-2 rounded-full px-7 text-base font-medium text-white transition-[filter] hover:brightness-110"
            >
              {t.landing.ctaCatalog}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>

            <span className="text-sm text-[var(--text-muted)]">
              {verifiedKnown
                ? lang === 'es'
                  ? `${count} scrapers verificados en el catálogo`
                  : `${count} verified scrapers in the catalog`
                : lang === 'es'
                  ? `${count} scrapers publicados en el catálogo`
                  : `${count} scrapers published in the catalog`}
            </span>
          </div>
        </div>
      </section>

      {/* ── Principios (doc §1.2) ────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-8 md:grid-cols-3">
          {t.landing.principles.map((p, i) => {
            const Icon = principleIcons[i] ?? ShieldCheck;
            return (
              <div key={p.title}>
                <IconTile>
                  <Icon className="h-6 w-6" aria-hidden />
                </IconTile>
                <h2 className="mt-5 text-lg font-semibold text-[var(--text-strong)]">{p.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{p.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Scrapers destacados ──────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            {/* Titulo extruido: una pila de copias del texto separadas en Z
                que sigue al puntero. Tres decisiones que no son las del
                ejemplo, y por que:

                `layers={18}` y `depth={1.3}` contra los 34 y 2.4 del demo.
                El demo esta pensado para una palabra de 7rem; aca el h2 mide
                24-30px, y 34 capas a 2,4px dan una extrusion de 81px, casi
                tres veces la altura de la letra: deja de ser relieve y pasa a
                ser un bloque. 18 x 1,3 son 23px, mas o menos tres cuartos del
                cuerpo. De paso son 19 copias del texto en el DOM en vez de 35.

                `autoOrbit={false}`: con el orbit prendido el componente deja
                un requestAnimationFrame corriendo para siempre. Apagado, el
                bucle se detiene solo cuando nada se mueve y vuelve cuando
                pasa el puntero. En esta pagina ya hay fibras, tres cards que
                se inclinan y el titular del hero.

                `depthColor`: el violeta de marca, que es lo que hace que el
                relieve se lea como nuestro y no como una sombra gris. */}
            <h2 className="text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              <DepthText
                text={t.landing.featuredTitle}
                layers={18}
                depth={1.3}
                depthColor="var(--color-brand-violet)"
                tilt={7}
                smoothing={0.14}
                perspective={700}
                autoOrbit={false}
                hoverPush={0.4}
                fontSize="inherit"
                fontWeight="inherit"
              />
            </h2>
            {/* Este texto afirmaba "Verificados en la ultima revision de
                salud" SIEMPRE, con las tres cards de abajo mostrando el badge
                "Sin verificar". El archivo ya calculaba `verifiedKnown` unas
                lineas mas arriba justamente para no mentir en el conteo, y
                aca lo afirmaba igual. Ahora cuelga del mismo dato. Ademas
                estaba hardcodeado con ternarios, fuera del diccionario. */}
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              {verifiedKnown
                ? t.landing.featuredSubtitleVerified
                : t.landing.featuredSubtitleUnreported}
            </p>
          </div>

          <Link
            href={`/${lang}/app/scrapers`}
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

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* `TiltCard` es CLIENTE y `ScraperCard` servidor: la card entra
              como children, o sea ya renderizada. El envoltorio solo la
              inclina; no toca ni su contenido ni sus datos. */}
          {featured.map((s) => (
            <TiltCard key={s.slug}>
              <ScraperCard scraper={s} t={t} lang={lang as Locale} />
            </TiltCard>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
