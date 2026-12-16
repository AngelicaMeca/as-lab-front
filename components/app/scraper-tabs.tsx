"use client";

import { useId, useState } from "react";
import { Check, Copy, Play, Table2, Terminal } from "lucide-react";
import type { ScraperDetail } from "@/lib/contract/scrapers";
import { isRunnable } from "@/lib/contract/scrapers";
import type { Dictionary } from "@/lib/i18n/dictionaries/es";
import { OutputTable } from "@/components/catalog/output-table";
import { HealthWarning } from "@/components/catalog/health-badge";
import { cn } from "@/lib/utils";

/* ============================================================================
   DETALLE DEL SCRAPER EN TRES PESTANAS — ZONA APP
   ----------------------------------------------------------------------------
   Es la seccion 7 del brief: Run / Input / Output, con la pestana activa
   marcada por un borde inferior en el violeta de marca
   (src/components/dashboard/Scrapers/viewDetail/TopMenu.tsx + ItemMenu.tsx).

   LO QUE CAMBIA RESPECTO DE CRAWLOS, y ninguna de las dos es decorativa:

   1. SON PESTANAS DE VERDAD. Crawlos usa tres <button> sueltos en un <div>:
      con el teclado hay que tabular por cada uno, nada anuncia que son un
      grupo, y el panel no esta asociado a su control. Aca es el patron ARIA
      completo —`role="tablist"`, flechas para moverse, un solo stop de
      tabulacion, `aria-controls`/`aria-labelledby`— que es lo que hace que
      una persona que navega con lector de pantalla sepa que hay tres vistas
      y en cual esta.

   2. EL COLOR NO ES LA UNICA SENA. La pestana activa de Crawlos se distingue
      solo por color de texto y borde. Aca lleva ademas `aria-selected`,
      peso de fuente y su icono: la regla 7 de CLAUDE.md (RNF-USA-02).

   El orden Run / Input / Output es el de Crawlos y se respeta, aunque Input
   venga antes que Run en el uso real: cambiarlo seria rediseñar, no portar.
   ========================================================================= */

type Tab = "run" | "input" | "output";

const TABS: { id: Tab; icon: typeof Play }[] = [
  { id: "run", icon: Play },
  { id: "input", icon: Terminal },
  { id: "output", icon: Table2 },
];

export function ScraperTabs({
  scraper,
  t,
}: {
  scraper: ScraperDetail;
  t: Dictionary;
}) {
  const [tab, setTab] = useState<Tab>("run");
  const base = useId();

  const label: Record<Tab, string> = {
    run: t.appDetail.tabRun,
    input: t.appDetail.tabInput,
    output: t.appDetail.tabOutput,
  };

  /* Flechas entre pestanas, con vuelta al principio. Es lo que se espera de
     un tablist y lo que Crawlos no tiene. */
  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;

    e.preventDefault();
    const next = TABS[(index + delta + TABS.length) % TABS.length]!;
    setTab(next.id);
    document.getElementById(`${base}-tab-${next.id}`)?.focus();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--surface-border)] bg-[var(--surface-raised)]">
      <div
        role="tablist"
        aria-label={t.appDetail.tabsLabel}
        className="flex items-center gap-2 border-b border-[var(--surface-border)] px-6"
      >
        {TABS.map(({ id, icon: Icon }, i) => {
          const active = tab === id;
          return (
            <button
              key={id}
              id={`${base}-tab-${id}`}
              role="tab"
              type="button"
              aria-selected={active}
              aria-controls={`${base}-panel-${id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "flex items-center gap-2 border-b-2 px-2 py-4 text-sm transition-colors",
                active
                  ? "border-[var(--app-violet-ink)] font-semibold text-[var(--app-violet-ink)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-strong)]",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {label[id]}
            </button>
          );
        })}
      </div>

      {TABS.map(({ id }) => (
        <div
          key={id}
          role="tabpanel"
          id={`${base}-panel-${id}`}
          aria-labelledby={`${base}-tab-${id}`}
          hidden={tab !== id}
          tabIndex={0}
          className="p-6"
        >
          {id === "run" && <RunTab scraper={scraper} t={t} />}
          {id === "input" && <InputTab scraper={scraper} t={t} />}
          {id === "output" && (
            <OutputTable
              columns={scraper.output_columns}
              rows={scraper.output_example}
              t={t}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Pestana Run ───────────────────────────────────────────────────────────── */

function RunTab({ scraper, t }: { scraper: ScraperDetail; t: Dictionary }) {
  return (
    <div className="space-y-5">
      {/* La salud primero, antes del comando. `isRunnable()` es la unica
          autoridad (regla 2); el aviso cambia segun `health_source`. */}
      <HealthWarning
        health={scraper.health}
        healthSource={scraper.health_source}
        t={t}
      />

      {!isRunnable(scraper) && (
        <p className="rounded-xl border border-[var(--callout-danger-border)] bg-[var(--callout-danger-bg)] px-4 py-3 text-sm text-[var(--text-strong)]">
          {t.appDetail.notRunnable}
        </p>
      )}

      <div>
        <h3 className="text-sm font-semibold text-[var(--text-strong)]">
          {t.appDetail.runWithApi}
        </h3>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.appDetail.runWithApiHelp}
        </p>
      </div>

      {scraper.curl_example ? (
        <CodeBlock code={scraper.curl_example} t={t} />
      ) : (
        /*
         * Sin ejemplo no se inventa uno. Un curl armado por el front contra
         * una URL que el front supone es la receta para que alguien copie un
         * comando que no funciona y crea que el scraper esta roto.
         */
        <p className="rounded-xl border border-dashed border-[var(--surface-border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">
          {t.appDetail.noCurl}
        </p>
      )}
    </div>
  );
}

/** Bloque de codigo con copiar. El boton dice lo que hizo, no solo cambia de icono. */
function CodeBlock({ code, t }: { code: string; t: Dictionary }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin permiso de portapapeles el comando sigue ahi para seleccionar a
      // mano: no hay nada que avisar que la persona no pueda ver.
    }
  }

  return (
    /*
     * El boton va en una BARRA ARRIBA del comando, no flotando encima.
     * Posicionado absoluto se montaba sobre el curl: el comando es una sola
     * linea larga con scroll horizontal, asi que el padding derecho no lo
     * salva —el texto pasa por debajo igual al scrollear—.
     */
    <div className="overflow-hidden rounded-xl border border-[var(--surface-border)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--surface-border)] bg-[var(--surface-sunken)] px-3 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
          curl
        </span>

        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--app-violet-ink)] hover:text-[var(--app-violet-ink)]"
        >
          {copied ? (
            <Check
              className="h-3.5 w-3.5 text-health-healthy-ink"
              aria-hidden
            />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden />
          )}
          {copied ? t.appDetail.copied : t.appDetail.copy}
        </button>
      </div>

      <pre className="overflow-x-auto bg-[var(--surface-sunken)] px-4 py-3 text-xs leading-relaxed">
        <code className="font-mono text-[var(--text)]">{code}</code>
      </pre>

      {/* El cambio de estado se anuncia: con un lector de pantalla, un icono
          que cambia no es un evento. */}
      <span aria-live="polite" className="sr-only">
        {copied ? t.appDetail.copied : ""}
      </span>
    </div>
  );
}

/* ── Pestana Input ─────────────────────────────────────────────────────────── */

function InputTab({ scraper, t }: { scraper: ScraperDetail; t: Dictionary }) {
  if (scraper.input_fields.length === 0) {
    return (
      <p className="text-sm text-[var(--text-muted)]">{t.appDetail.noInputs}</p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-muted)]">
        {t.appDetail.inputHelp}
      </p>

      {/*
       * Tabla y no un formulario: esta pestana DOCUMENTA el input, no lo
       * manda. El formulario de verdad se genera del schema (ADR-08) y vive
       * en el panel de corrida, que pide sesion. Mostrar acá un formulario
       * que no se puede enviar es prometer algo que no pasa.
       */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--surface-border)] text-left">
              <th className="px-3 py-2 font-semibold text-[var(--text-strong)]">
                {t.appDetail.colField}
              </th>
              <th className="px-3 py-2 font-semibold text-[var(--text-strong)]">
                {t.appDetail.colType}
              </th>
              <th className="px-3 py-2 font-semibold text-[var(--text-strong)]">
                {t.appDetail.colRequired}
              </th>
              <th className="px-3 py-2 font-semibold text-[var(--text-strong)]">
                {t.appDetail.colHelp}
              </th>
            </tr>
          </thead>
          <tbody>
            {scraper.input_fields.map((f) => (
              <tr
                key={f.name}
                className="border-b border-[var(--surface-border)] last:border-0"
              >
                <td className="px-3 py-2">
                  <span className="font-mono text-xs text-[var(--text-strong)]">
                    {f.name}
                  </span>
                  {f.label !== f.name && (
                    <span className="block text-xs text-[var(--text-muted)]">
                      {f.label}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-[var(--text-muted)]">{f.type}</td>
                <td className="px-3 py-2">
                  {/* Texto, no un punto de color: la regla 7 otra vez. */}
                  {f.required ? t.appDetail.yes : t.appDetail.no}
                </td>
                <td className="px-3 py-2 text-[var(--text-muted)]">
                  {f.description ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
