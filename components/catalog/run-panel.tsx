'use client';

import { useEffect, useId, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import type { InputField, ScraperDetail } from '@/lib/contract/scrapers';
import type { RunEstimate } from '@/lib/contract/runs';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { Button, Callout, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { HealthWarning } from './health-badge';
import { OutputTable } from './output-table';
import { formatUsd } from '@/lib/utils';

/* ============================================================================
   PANEL DE EJECUCION
   ----------------------------------------------------------------------------
   Doc §12.3: "boton Probar (abre el formulario en un panel sin cambiar de
   pagina)" y "Del catalogo al formulario: 1 clic".

   El formulario se GENERA de input_fields (ADR-08, JSON Schema). No hay un
   formulario escrito a mano por scraper: eso es lo que permite que el catalogo
   crezca a 89 colectores de Bright Data sin tocar el front.

   Muestra el costo MAXIMO antes de ejecutar (RF-MCP-04 pide lo mismo para
   agentes; no hay razon para que una persona vea menos).
   ========================================================================= */

type FieldValues = Record<string, string>;

function initialValues(fields: InputField[]): FieldValues {
  return Object.fromEntries(
    fields.map((f) => [f.name, f.type === 'enum' ? (f.options?.[0]?.value ?? '') : '']),
  );
}

/** Convierte el texto del formulario al `inputs[]` que espera POST /runs. */
function buildInputs(fields: InputField[], values: FieldValues): Record<string, unknown>[] {
  const listField = fields.find((f) => f.type === 'string_list' || f.type === 'url_list');

  // Un campo de lista genera un input por linea (doc RF-EJE-01: inputs[]).
  if (listField) {
    const lines = (values[listField.name] ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const rest = Object.fromEntries(
      fields.filter((f) => f !== listField && values[f.name]).map((f) => [f.name, values[f.name]]),
    );

    return lines.map((line) => ({ [listField.name]: line, ...rest }));
  }

  return [Object.fromEntries(fields.filter((f) => values[f.name]).map((f) => [f.name, values[f.name]]))];
}

function missingRequired(fields: InputField[], values: FieldValues): string[] {
  return fields.filter((f) => f.required && !values[f.name]?.trim()).map((f) => f.name);
}

export function RunPanel({
  scraper,
  t,
  lang,
  onClose,
}: {
  scraper: ScraperDetail;
  t: Dictionary;
  lang: 'es' | 'en';
  onClose: () => void;
}) {
  const formId = useId();
  const [values, setValues] = useState<FieldValues>(() => initialValues(scraper.input_fields));
  const [maxRecords, setMaxRecords] = useState(scraper.default_max_records);
  const [estimate, setEstimate] = useState<RunEstimate | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const missing = missingRequired(scraper.input_fields, values);

  // Cerrar con Escape. Un panel que solo se cierra con el mouse es una trampa
  // para teclado (RNF-USA-02).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Costo maximo, recalculado cuando cambia el limite.
  useEffect(() => {
    let cancelled = false;
    setEstimate(null);

    fetch('/api/v2/runs/estimate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scraper_slug: scraper.slug, max_records_total: maxRecords }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setEstimate(data as RunEstimate);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [scraper.slug, maxRecords]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);

    if (missing.length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/v2/runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scraper_slug: scraper.slug,
          inputs: buildInputs(scraper.input_fields, values),
          max_records_total: maxRecords,
          output_format: 'json',
        }),
      });

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        setError(body?.error?.message ?? 'No pudimos lanzar la corrida.');
        return;
      }

      // Con EP-5 listo, aca se navega a /app/runs/{id}. Todavia no existe.
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${formId}-title`}
      className="surface-card flex h-full flex-col overflow-y-auto p-5"
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--text-muted)]">{t.run.panelTitle}</p>
          <h2 id={`${formId}-title`} className="mt-1 text-lg font-semibold text-[var(--text-strong)]">
            {scraper.name}
          </h2>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label={t.run.close}>
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </header>

      <div className="mt-4 space-y-4">
        <HealthWarning health={scraper.health} t={t} />

        <form onSubmit={submit} className="space-y-4">
          {scraper.input_fields.map((field) => {
            const fieldId = `${formId}-${field.name}`;
            const isMissing = touched && missing.includes(field.name);

            return (
              <div key={field.name} className="space-y-1.5">
                <Label htmlFor={fieldId}>
                  {field.label}{' '}
                  <span className="font-normal text-[var(--text-muted)]">
                    ({field.required ? t.detail.required : t.detail.optional})
                  </span>
                </Label>

                {field.type === 'string_list' || field.type === 'url_list' ? (
                  <Textarea
                    id={fieldId}
                    rows={5}
                    placeholder={field.placeholder}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                    aria-invalid={isMissing}
                    aria-describedby={`${fieldId}-help`}
                  />
                ) : field.type === 'enum' ? (
                  <Select
                    id={fieldId}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  >
                    {field.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id={fieldId}
                    type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'}
                    placeholder={field.placeholder}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                    aria-invalid={isMissing}
                    aria-describedby={`${fieldId}-help`}
                  />
                )}

                <p id={`${fieldId}-help`} className="text-xs text-[var(--text-muted)]">
                  {isMissing
                    ? lang === 'es'
                      ? 'Este campo es obligatorio.'
                      : 'This field is required.'
                    : (field.description ??
                      (field.type === 'string_list' || field.type === 'url_list'
                        ? t.run.oneLineperInput
                        : ''))}
                </p>
              </div>
            );
          })}

          {/* ── Limite de registros ───────────────────────────────────────── */}
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-limit`}>{t.run.limitLabel}</Label>
            <Input
              id={`${formId}-limit`}
              type="number"
              min={1}
              value={maxRecords}
              onChange={(e) => setMaxRecords(Math.max(1, Number(e.target.value) || 1))}
              aria-describedby={`${formId}-limit-help`}
            />
            <p id={`${formId}-limit-help`} className="text-xs text-[var(--text-muted)]">
              {t.run.limitHelp}
            </p>
          </div>

          {/* ── Costo maximo ──────────────────────────────────────────────── */}
          <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-sunken)] p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-[var(--text)]">{t.run.estimate}</span>
              <span className="font-mono text-base font-semibold text-[var(--text-strong)]">
                {estimate ? formatUsd(estimate.max_cost_usd) : '—'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">{t.run.estimateHelp}</p>
          </div>

          {error && (
            <Callout tone="warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </Callout>
          )}

          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {submitting ? t.run.submitting : t.run.submit}
          </Button>
        </form>

        {/* ── Que vas a recibir ─────────────────────────────────────────────
            Mostrar el ejemplo de output JUNTO al formulario, no en otra
            pestana: la pregunta "son estos los datos que necesito" aparece
            justo cuando estas por pagar. */}
        <section className="space-y-2 border-t border-[var(--surface-border)] pt-4">
          <h3 className="text-sm font-semibold text-[var(--text-strong)]">{t.detail.outputExample}</h3>
          <OutputTable columns={scraper.output_columns} rows={scraper.output_example} t={t} />
        </section>
      </div>
    </aside>
  );
}
