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

/* ============================================================================
   LOS CODIGOS, EN UN SOLO LUGAR
   ----------------------------------------------------------------------------
   Por que un objeto de constantes y no strings sueltos:

   `AsLabApiError.code` tiene que seguir aceptando cualquier string, porque los
   codigos que vienen en el cuerpo de un error de la API los decide la API y no
   nosotros. Eso significa que `err.code === 'INVALID_CREDENTIALS'` no tiene
   ninguna proteccion de compilacion: si alguien renombra el codigo donde se
   LANZA y se olvida de donde se COMPARA, el build sigue verde y el unico
   efecto visible es que la contrasena equivocada pasa a mostrar "algo fallo de
   nuestro lado" en vez del mensaje correcto. Un bug silencioso y molesto de
   rastrear.

   Con `ERR`, las dos puntas leen la misma constante: renombrar el valor no
   rompe nada y borrar la clave rompe el build en los dos lados a la vez.

   Los codigos que NO estan aca son los que inventa la API: esos llegan como
   string y caen en el mensaje generico del contrato, que ya viene en lenguaje
   humano por el §10.1.
   ========================================================================= */
export const ERR = {
  /** La cuenta o la contrasena no son correctas. OJO: el backend devuelve el
   *  mismo 400 para contrasena equivocada y para cuenta sin activar, asi que
   *  este codigo cubre los dos casos y el mensaje tambien (ver §6.4). */
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  /** La API devolvio 401/403 con un token: la sesion ya no vale. */
  SESSION_REJECTED: 'SESSION_REJECTED',
  /** No se pudo contactar la API. El motivo completo va al log, no al cliente. */
  BACKEND_UNREACHABLE: 'BACKEND_UNREACHABLE',
  /** Falta configuracion: AS_LAB_API_URL. */
  NO_API_URL: 'NO_API_URL',
  /** La API contesto, pero con algo que no entendemos o un error suyo. */
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  /** La accion existe en el contrato pero todavia no esta implementada. */
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  /** Hace falta sesion para esto. */
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNEXPECTED_ERROR: 'UNEXPECTED_ERROR',
} as const;

/** Los codigos que ponemos nosotros. La API puede mandar otros. */
export type AsLabErrorCode = (typeof ERR)[keyof typeof ERR];

export class AsLabApiError extends Error {
  constructor(
    /** `AsLabErrorCode` para los nuestros; `string` porque la API manda suyos. */
    readonly code: AsLabErrorCode | string,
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
