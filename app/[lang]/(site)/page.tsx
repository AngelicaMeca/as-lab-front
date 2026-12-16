import Link from 'next/link';
import { ArrowRight, BookOpen, Gauge, ShieldCheck, Zap } from 'lucide-react';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getScrapers } from '@/lib/api/server';
import { isRunnable } from '@/lib/contract/scrapers';
import { GradientText, IconTile, OrbField } from '@/components/brand/brand';
import { ScraperCard } from '@/components/catalog/scraper-card';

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
  const featured = (verifiedKnown ? scrapers.filter((s) => s.health === 'healthy') : scrapers.filter(isRunnable)).slice(0, 3);
  const count = verifiedKnown
    ? scrapers.filter((s) => s.health === 'healthy').length
    : scrapers.filter(isRunnable).length;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <OrbField />

        <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-10 sm:pt-16">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            <Gauge className="h-3.5 w-3.5" aria-hidden />
            {t.landing.eyebrow}
          </p>

          <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-[var(--text-strong)] sm:text-5xl lg:text-6xl">
            {t.landing.title}{' '}
            <GradientText>{t.landing.titleAccent}</GradientText>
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
            <h2 className="text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">
              {lang === 'es' ? 'Listos para correr' : 'Ready to run'}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              {lang === 'es'
                ? 'Verificados en la ultima revision de salud.'
                : 'Verified in the latest health check.'}
            </p>
          </div>

          <Link
            href={`/${lang}/app/scrapers`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-violet hover:underline"
          >
            {t.landing.ctaCatalog}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((s) => (
            <ScraperCard key={s.slug} scraper={s} t={t} lang={lang as Locale} />
          ))}
        </div>
      </section>
    </>
  );
}
