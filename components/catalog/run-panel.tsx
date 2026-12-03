'use client';

import { useEffect, useId, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import type { InputField, ScraperDetail } from '@/lib/contract/scrapers';
import type { RunEstimate } from '@/lib/contract/runs';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { Button, Callout, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { HealthWarning } from './health-badge';
import { OutputTable } from './output-table';
import { formatPrice } from '@/lib/utils';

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

/**
 * Limite por defecto cuando la API no define uno. La v1 no tiene columna de
 * limite por scraper (sus ejemplos de curl usan 10, que es muy poco para una
 * corrida real). Es una eleccion del front, no un dato del catalogo.
 */
/** Cuanto se espera despues de la ultima tecla antes de pedir el estimado. */
const ESTIMATE_DEBOUNCE_MS = 400;

const FALLBACK_MAX_RECORDS = 1000;

function initialValues(fields: InputField[]): FieldValues {
  return Object.fromEntries(
    fields.map((f) => [f.name, f.type === 'enum' ? (f.options?.[0]?.value ?? '') : '']),
  );
}

/**
 * El formulario guarda todo como texto, pero la API valida TIPOS: en
 * `validate_inputs` de as-lab-backend, un `number` tiene que llegar como
 * numero y un `boolean` como booleano, o la corrida se rechaza con 422.
 */
function coerce(field: InputField, raw: string): unknown {
  if (field.type === 'number') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : raw;
  }
  if (field.type === 'boolean') return raw === 'true';
  return raw;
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
      fields
        .filter((f) => f !== listField && values[f.name])
        .map((f) => [f.name, coerce(f, values[f.name])]),
    );

    return lines.map((line) => ({ [listField.name]: line, ...rest }));
  }

  return [
    Object.fromEntries(
      fields.filter((f) => values[f.name]).map((f) => [f.name, coerce(f, values[f.name])]),
    ),
  ];
}

function missingRequired(fields: InputField[], values: FieldValues): string[] {
  return fields
    .filter((f) => f.type !== 'unsupported' && f.required && !values[f.name]?.trim())
    .map((f) => f.name);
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
  const [maxRecords, setMaxRecords] = useState(scraper.default_max_records ?? FALLBACK_MAX_RECORDS);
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
  //
  // Con debounce, y no por prolijidad: desde que el estimado mira el saldo de
  // la sesion, cada pedido arrastra una llamada autenticada al backend por el
  // tunel SSH. Escribir "10000" son cinco cambios de estado, o sea cinco
  // consultas de saldo de las que se usa una.
  useEffect(() => {
    let cancelled = false;
    setEstimate(null);

    const timer = setTimeout(() => {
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
    }, ESTIMATE_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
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
        <HealthWarning health={scraper.health} healthSource={scraper.health_source} t={t} />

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
                ) : field.type === 'boolean' ? (
                  <Select
                    id={fieldId}
                    value={values[field.name] ?? 'false'}
                    onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  >
                    <option value="false">{t.run.booleanNo}</option>
                    <option value="true">{t.run.booleanYes}</option>
                  </Select>
                ) : field.type === 'unsupported' ? (
                  // El schema pide un tipo que este formulario no sabe armar
                  // (hoy: `object`). Deshabilitado y avisando, en vez de mandar
                  // algo que el scraper va a rechazar.
                  <Input id={fieldId} disabled value="" placeholder={t.run.unsupportedField} />
                ) : (
                  <Input
                    id={fieldId}
                    type={
                      field.type === 'number'
                        ? 'number'
                        : field.type === 'url'
                          ? 'url'
                          : field.type === 'date'
                            ? 'date'
                            : 'text'
                    }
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
                {estimate ? formatPrice(estimate.max_cost, estimate.unit, t.units.credits) : '—'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">{t.run.estimateHelp}</p>

            {/* El SALDO. Sin esto, el login no cambia nada visible en este
                panel: el techo se calculaba igual, el saldo se pedia a la API
                con el Bearer del usuario y despues se descartaba, asi que
                nunca aparecia el aviso de "no te alcanza" que era el objetivo
                de la §6.5.

                `balance === null` no se muestra como 0 ni se omite en silencio:
                no saber el saldo es un estado, y es distinto de tenerlo en
                cero. */}
            {estimate && (
              <div className="mt-2.5 flex items-baseline justify-between gap-2 border-t border-[var(--surface-border)] pt-2.5">
                <span className="text-xs text-[var(--text-muted)]">{t.run.balance}</span>
                <span className="font-mono text-xs text-[var(--text)]">
                  {estimate.balance === null
                    ? t.run.balanceUnknown
                    : formatPrice(estimate.balance, estimate.unit, t.units.credits)}
                </span>
              </div>
            )}

            {/* Solo cuando se SABE que no alcanza. `sufficient_balance` en
                `null` significa "no se sabe", y de eso no se deduce ni que
                alcanza ni que no. El icono acompana al texto: el color no es
                el unico portador (RNF-USA-02). */}
            {estimate?.sufficient_balance === false && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-[var(--text-strong)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-health-degraded" aria-hidden />
                <span>{t.run.insufficient}</span>
              </p>
            )}
            {/* De donde salio el numero. Un techo calculado por el front no es
                lo mismo que uno confirmado por la API, y el usuario tiene
                derecho a saber cual de los dos esta mirando. */}
            {estimate?.computed_by === 'front' && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">{t.run.estimateLocal}</p>
            )}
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
