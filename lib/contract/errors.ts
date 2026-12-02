import { z } from 'zod';

/* ============================================================================
   CONTRATO — ERRORES
   Doc §10.1: status HTTP real + cuerpo uniforme. Y RNF-USA-03: mensajes claros
   y accionables, nunca "Internal error".
   ========================================================================= */

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
    request_id: z.string().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/**
 * Codigos que el front trata distinto porque tienen una accion clara para el
 * usuario. Cualquier otro codigo cae en el mensaje generico de la API, que por
 * contrato ya viene en lenguaje humano.
 */
export const ACTIONABLE_ERRORS: Record<string, { es: string; en: string }> = {
  INSUFFICIENT_CREDITS: {
    es: 'No te alcanzan los creditos para esta corrida. Podes bajar el limite de registros o comprar un pack.',
    en: 'Not enough credits for this run. Lower the record limit or buy a pack.',
  },
  SCRAPER_PAUSED: {
    es: 'Este scraper esta pausado porque dejo de funcionar. Te avisamos cuando vuelva.',
    en: 'This scraper is paused because it stopped working. We will let you know when it is back.',
  },
  VALIDATION_ERROR: {
    es: 'Revisa los campos marcados.',
    en: 'Check the highlighted fields.',
  },
  CONCURRENCY_LIMIT: {
    es: 'Llegaste al limite de corridas simultaneas de tu plan. Esta queda en cola.',
    en: 'You reached your plan concurrent-run limit. This one is queued.',
  },
  RATE_LIMITED: {
    es: 'Demasiadas solicitudes seguidas. Espera unos segundos.',
    en: 'Too many requests in a row. Wait a few seconds.',
  },
};

export class AsLabApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details?: Record<string, unknown>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'AsLabApiError';
  }

  /** Mensaje para mostrarle a una persona, en su idioma. */
  humanMessage(lang: 'es' | 'en'): string {
    return ACTIONABLE_ERRORS[this.code]?.[lang] ?? this.message;
  }
}
