import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, Clock, ExternalLink, Eye, Info, LogIn } from 'lucide-react';
import { redirect } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { usingFixtures } from '@/lib/api/server';
import { demoUiRequested } from '@/lib/demo';
import { getSessionStatus } from '@/lib/auth/session';
import { ButtonLink, Callout, CalloutIcon } from '@/components/ui/primitives';
import { GradientText } from '@/components/brand/brand';
import { LandingFibers } from '@/components/site/landing-fibers';
import { TiltCard } from '@/components/ui/tilt-card';
import FoldText from '@/components/vendor/fold-text/fold-text';
import { LoginForm } from '@/components/auth/login-form';

/* ============================================================================
   PANTALLA DE LOGIN — EP-6
   ----------------------------------------------------------------------------
   `force-dynamic` por la §6.6: esta pantalla y cualquiera con datos de sesion
   quedan fuera de toda cache. Hoy no lee cookies, pero el dia que lo haga el
   olvido costaria servirle a alguien el saldo de otro, asi que la regla va
   escrita ahora.

   Dice TRES cosas, y ninguna es decorativa (§6.3):

     1. Que destraba la sesion. Sin esto el formulario pide credenciales sin
        decir para que.
     2. Que las cuentas las da de alta el equipo. Sin esto, quien no tiene
        cuenta queda en una pantalla sin salida y prueba contrasenas.
     3. Que el catalogo se ve sin entrar. El login no es un muro: la mitad del
        producto es publica, y esconderlo perderia a quien solo vino a mirar.
   ========================================================================= */

export const dynamic = 'force-dynamic';


/** Una pantalla de sesion no tiene nada que hacer en un indice de busqueda. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const SITE_URL = 'https://autoscraping.com';

export default async function LoginPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  // Con sesion abierta esta pantalla se contradice con el navbar de arriba:
  // ahi aparece tu email y aca abajo te piden credenciales. Si ya entraste, al
  // catalogo, que es a donde te lleva el login igual.
  const status = await getSessionStatus();
  if (status.state === 'active') redirect(`/${lang}/app/scrapers`);

  const t = getDictionary(lang as Locale);
  // "No hay API contra la que entrar" deja de ser cierto con el modo demo
  // encendido: ahi `loginWithPassword` devuelve un token ficticio y la sesion
  // se abre. Si no se descontara, el formulario quedaba deshabilitado y con un
  // aviso rojo que contradecia a la pantalla misma. Que la sesion es ficticia
  // ya lo dice el aviso `provisional` del layout, que trae su linea de demo.
  const fixtures = usingFixtures() && !demoUiRequested();
  // Hay cookie pero vencida: a esta pantalla no llego por gusto, la echaron.
  const expired = status.state === 'expired';

  // Por donde se pide una cuenta es una PREGUNTA ABIERTA (§9, dueno: Francisco):
  // nadie definio todavia un canal de activacion ni una direccion de soporte.
  // Hasta que se defina, se manda al canal de contacto que SI existe y que
  // alguien lee, en vez de inventar un mail que nadie atiende.
  const requestAccountUrl = `${SITE_URL}/${lang}/book-a-meeting`;

  return (
    /* EL MISMO FONDO QUE LA LANDING, a pedido (29/12/2026).
       ----------------------------------------------------------------------
       Antes aca iba `OrbField`, otra firma de marca. El comentario de la
       landing decia que el campo NO iba en el layout publico justamente para
       que el login se quedara opaco "porque no tiene campo detras". Eso se
       revierte: ahora el login lo tiene propio, igual que el catalogo.

       Las tres capas van juntas y en este orden, porque trabajan juntas:

         · `.public-field`  — el degradado y el grano. `absolute`, no `fixed`:
            asi mide todo el documento y scrollea con la tarjeta. Con `fixed`
            el vidrio desenfoca un fondo que no se mueve y el material se lee
            como calcomania. El `top` negativo de la clase lo estira por
            detras del navbar.
         · `LandingFibers` — las fibras animadas. Es cliente y se apaga sola
            con `prefers-reduced-motion`.
         · `.public-glass`  — el velo que hace que la `surface-card` de adentro
            se lea como vidrio sobre el campo.

       `overflow-hidden` se va: lo pedia el `OrbField`, que se desbordaba. El
       campo ya recorta solo. */
    <div className="public-glass relative">
      <div className="public-field" aria-hidden />
      <LandingFibers />

      <div className="relative z-10 mx-auto max-w-7xl px-6 py-14 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-20">
        {/* ── El formulario ── */}
          <div>
            {/* Mismo tratamiento que el eyebrow de la landing: pill con borde,
                no texto uppercase pelado. Mismo rol, mismo tratamiento. */}
            {/* `--text` y no `--text-muted`, igual que la pastilla de la
                landing: 12px sobre relleno translucido medido en 3,96:1,
                abajo del 4,5 de WCAG 1.4.3. */}
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-wide text-[var(--text)]">
              <LogIn className="h-3.5 w-3.5" aria-hidden />
              {t.auth.eyebrow}
            </p>

            {/* EL MISMO TITULAR QUE LA LANDING, a pedido: se despliega letra
                por letra.

                `FoldText` recibe un STRING y no hijos, asi que son DOS
                instancias —la frase y su acento con degrade— con los mismos
                parametros que el h1 de la landing. El `delay` de la segunda
                hace que sea UNA sola ola cruzando el titulo y no dos en
                paralelo.

                `fontSize` y `fontWeight` en 'inherit': manda el h1, que ya
                trae la escala responsive del sistema.

                `hoverRefold`: las letras cerca del cursor se pliegan un poco
                y vuelven solas. Es lo unico que sigue vivo despues de la
                entrada. Se apaga con `prefers-reduced-motion`. */}
            <h1 className="mt-6 text-3xl font-bold leading-[1.1] tracking-tight text-[var(--text-strong)] sm:text-4xl lg:text-5xl">
              <FoldText
                text={t.auth.title}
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
              {/* `font-display font-normal italic tracking-normal`, igual que
                  en la landing: la familia y la cursiva se heredan hasta cada
                  letra que parte `FoldText`, que no toca `font-family` ni
                  `font-style`. `font-normal` es obligatorio y no estetico —el
                  h1 es `font-bold` y esta familia no tiene bold, asi que
                  heredarlo pide una negrita sintetica—. `tracking-normal` por
                  lo mismo: el h1 lleva `tracking-tight`, que es el ajuste
                  optico de Inter en bold, y una cursiva serif ya viene con
                  sus letras inclinadas una contra otra. */}
              <GradientText className="font-display font-normal italic tracking-normal">
                <FoldText
                  text={t.auth.titleAccent}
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

            <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--text)] sm:text-base">
              {t.auth.subtitle}
            </p>

            {/* §7.6: en fixtures se dice ANTES, no despues de que alguien
                escribio su contrasena y la mando. El error `no_api` existe,
                pero llegar a el requiere intentarlo, y el aviso global del
                layout es un banner generico abajo que no habla de esto. */}
            {fixtures && (
              <Callout tone="warning" className="mt-6 items-start">
                <CalloutIcon tone="warning" icon={Info} />
                <p>{t.auth.fixturesNotice}</p>
              </Callout>
            )}

            {/* Quien llega aca con una sesion vencida no vino a entrar: lo
                echaron. Sin este aviso, la pantalla cambio sola y no dice por
                que, que se siente como un error del sitio. */}
            {expired && !fixtures && (
              <Callout tone="info" className="mt-6 items-start">
                <CalloutIcon tone="warning" icon={Clock} />
                <p>{t.auth.expiredNotice}</p>
              </Callout>
            )}

            {/* `surface-card` es la utilidad nombrada que ya usa ScraperCard.
                Reescribirla a mano era reinventar una primitiva.

                `TiltCard` encima, igual que las tarjetas de la landing, a
                pedido: la tarjeta se inclina siguiendo al cursor. Es cliente y
                recibe la card como children, o sea ya renderizada: no toca ni
                su contenido ni el formulario de adentro. */}
            {/* `stretch={false}`: aca el envoltorio es un item de grilla que
                se estira al alto de toda la columna, asi que el `height: 100%`
                que usa la grilla de scrapers haria crecer esta card hasta
                taparle el pie a la pagina. */}
            <TiltCard className="mt-8" stretch={false}>
              <div className="surface-card p-6">
                <LoginForm t={t} lang={lang as Locale} disabled={fixtures} />
              </div>
            </TiltCard>
          </div>

          {/* ── Las tres cosas que la pantalla tiene que decir ── */}
          <aside className="space-y-8 lg:self-center">
          <section>
            <h2 className="text-sm font-semibold text-[var(--text-strong)]">{t.auth.unlocksTitle}</h2>
            <ul className="mt-3 space-y-2">
              {t.auth.unlocks.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm text-[var(--text)]">
                  {/* NO va `text-health-healthy`: globals.css dice de esos
                      tokens "Son estado, no decoracion". Un tilde verde de
                      salud en una lista de beneficios le ensena al ojo que
                      verde significa cualquier cosa, y despues en el catalogo
                      verde significa "este scraper esta sano". */}
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-card border border-[var(--surface-border)] bg-[var(--surface-sunken)] p-5">
            <h2 className="text-sm font-semibold text-[var(--text-strong)]">{t.auth.noAccountTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{t.auth.noAccountBody}</p>
            <ButtonLink
              href={requestAccountUrl}
              variant="outline"
              size="sm"
              className="mt-4"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.auth.noAccountCta}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              {/* La apertura en pestana nueva se anuncia: el icono es
                  aria-hidden, asi que sin esto no existe para un lector. */}
              <span className="sr-only">{t.auth.newTab}</span>
            </ButtonLink>

            {/* "Pedir una cuenta" no cubre a quien YA tiene cuenta y perdio la
                contrasena. La pantalla de recuperacion esta fuera de alcance
                (§3: la API existe, la UI espera), pero dejar a esa persona sin
                ninguna salida es distinto de no tener la pantalla. */}
            <p className="mt-4 border-t border-[var(--surface-border)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
              {t.auth.forgotPassword}
            </p>
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-strong)]">
              <Eye className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
              {t.auth.browseTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{t.auth.browseBody}</p>
            <Link
              href={`/${lang}/app/scrapers`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-strong)] underline decoration-[var(--surface-border)] underline-offset-4 hover:decoration-[var(--accent)]"
            >
              {t.auth.browseCta}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
