import Link from 'next/link';
import { ArrowRight, Database, FileSearch, Globe } from 'lucide-react';
import { isRunnable, type ScraperSummary } from '@/lib/contract/scrapers';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { Badge, Button, ButtonLink } from '@/components/ui/primitives';
import { HealthBadge } from './health-badge';
import { formatPrice } from '@/lib/utils';

/* ============================================================================
   TARJETA DE SCRAPER
   ----------------------------------------------------------------------------
   La pieza central del pedido de Angelica (tarea Asana "Cambiar el landing
   UX/UI", RF-WEB-02, doc §12.3). Tiene que contestar en la tarjeta misma, sin
   abrir nada:

     - de que sitio es           → logo o inicial + dominio
     - que extrae               → una linea, no un parrafo
     - que necesita             → inputs requeridos
     - cuanto cuesta            → precio por 1.000 registros
     - si funciona              → salud, con icono y texto

   Y un boton "Probar" que abre el formulario en un panel SIN cambiar de
   pagina: eso es el "1 clic del catalogo al formulario" del doc §12.3.

   Por que el precio va por 1.000 y no por registro: a 0,0025 USD por registro
   nadie puede comparar dos scrapers de un vistazo. El doc §12.3 lo pide asi.
   ========================================================================= */

const typeIcon = {
  discovery: FileSearch,
  pdp: Database,
} as const;

export function ScraperCard({
  scraper,
  t,
  lang,
  onTry,
  publico = false,
}: {
  scraper: ScraperSummary;
  t: Dictionary;
  lang: Locale;
  onTry?: (slug: string) => void;
  /* La tarjeta se usa en las dos zonas. En la publica la ficha NO puede
     llevar a `/app/...`: seria echar a quien no tiene sesion justo cuando
     esta mirando el catalogo. Desde el 29/12/2026 hay ficha publica. */
  publico?: boolean;
}) {
  const TypeIcon = typeIcon[scraper.type];
  const runnable = isRunnable(scraper);

  // En la zona app la ficha vive bajo su empresa; el slug de empresa es el
  // dominio normalizado, igual que en `groupByCompany`. En la zona publica la
  // ficha es plana, un scraper por URL, que es lo que Google indexa.
  const companySlug = scraper.domain.replace(/^www\./, '').toLowerCase();
  const detailHref = publico
    ? `/${lang}/scrapers/${encodeURIComponent(scraper.slug)}`
    : `/${lang}/app/scrapers/${encodeURIComponent(companySlug)}` +
      `/${encodeURIComponent(scraper.slug)}`;

  return (
    <article className="surface-card group flex flex-col gap-4 p-5 transition-colors hover:border-brand-violet/40">
      {/* ── Identidad del sitio ─────────────────────────────────────────── */}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-tile)] border border-[var(--surface-border)] bg-[var(--surface-sunken)] text-sm font-semibold text-[var(--text-strong)]">
          {scraper.company.charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold leading-tight text-[var(--text-strong)]">
            <Link
              href={detailHref}
              /* Mismo motivo que el link de la landing: el token crudo es
                 demasiado oscuro para texto. Se usa el "ink". */
              className="hover:text-[var(--color-brand-violet-ink)] focus-visible:text-[var(--color-brand-violet-ink)]"
            >
              {scraper.name}
            </Link>
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Globe className="h-3 w-3" aria-hidden />
            <span className="truncate">{scraper.domain}</span>
          </p>
        </div>

        <HealthBadge health={scraper.health} t={t} />
      </div>

      {/* ── Que extrae ──────────────────────────────────────────────────── */}
      <p className="text-sm leading-relaxed text-[var(--text)]">{scraper.summary}</p>

      {/* ── Tipo y que necesita ─────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* El texto va en el color por defecto de `Badge`, no en
            `text-brand-violet`. Medido: el violeta de marca sobre esta
            superficie da 2,37:1, muy abajo del 4,5 de WCAG 1.4.3 —y el icono
            de adentro hereda ese color, asi que tampoco llegaba al 3:1 de
            1.4.11—. La tinta clara `--color-brand-violet-ink` tampoco
            alcanza: da 3,88:1 (calculado). El borde violeta se queda y sigue
            distinguiendo a este badge de los de inputs; el tipo ademas va
            escrito con todas las letras, asi que el color nunca fue el unico
            portador (RNF-USA-02). */}
        <Badge className="border-brand-violet/30">
          <TypeIcon className="h-3 w-3" aria-hidden />
          {scraper.type === 'discovery' ? t.catalog.filters.discovery : t.catalog.filters.pdp}
        </Badge>
        {scraper.required_inputs.map((input) => (
          <Badge key={input} className="font-mono">
            {input}
          </Badge>
        ))}
      </div>

      {/* ── Precio y accion ─────────────────────────────────────────────── */}
      <div className="mt-auto flex items-end justify-between gap-3 border-t border-[var(--surface-border)] pt-4">
        <div>
          <p className="text-lg font-semibold leading-none text-[var(--text-strong)]">
            {formatPrice(scraper.price_per_1k_records, scraper.price_unit, t.units.credits)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.catalog.card.per1k}</p>
        </div>

        {runnable ? (
          onTry ? (
            <Button variant="brand" size="sm" onClick={() => onTry(scraper.slug)}>
              {t.catalog.card.try}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Button>
          ) : (
            /* Sin onTry no hay panel que abrir.

               En la ZONA PUBLICA va al login, a pedido (29/12/2026): correr
               algo pide sesion de todas formas —`createRun` devuelve 401
               AUTH_REQUIRED— asi que mandar primero a la ficha agregaba un
               paso para terminar igual en el login.

               SIN `?next=`: la pagina de login no lee ese parametro hoy, asi
               que agregarlo seria prometer una vuelta que no pasa. Cuando el
               login soporte retorno (EP-6), el lugar donde se agrega es este.

               En la zona app, al detalle: ahi ya hay sesion. */
            <ButtonLink
              href={publico ? `/${lang}/login` : detailHref}
              variant="brand"
              size="sm"
            >
              {t.catalog.card.try}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </ButtonLink>
          )
        ) : (
          /* Doc RF-CAT-02: 🔴 y ⚪ no se ejecutan. Se muestran igual, pero el
             boton no miente: dice que no esta disponible y manda al detalle,
             donde se explica por que. */
          <Link
            href={detailHref}
            className="text-xs font-medium text-[var(--text-muted)] underline decoration-dotted underline-offset-4 hover:text-[var(--text-strong)]"
          >
            {t.catalog.card.unavailable}
          </Link>
        )}
      </div>
    </article>
  );
}
