import { NextResponse } from 'next/server';
import { createRun, estimateRun, getScraper, getScrapers } from '@/lib/api/server';
import { createRunSchema } from '@/lib/contract/runs';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
import { getSession } from '@/lib/auth/session';
import { z } from 'zod';

/* ============================================================================
   BFF — SUPERFICIE HTTP
   ----------------------------------------------------------------------------
   Lo que los componentes CLIENTE pueden pedir. Los componentes servidor usan
   lib/api/server.ts directamente, sin dar la vuelta por HTTP.

   Las rutas imitan a proposito las de la API v2 (§10.2), asi que el dia que
   AS_LAB_API_URL apunte a la API real, lo unico que cambia es de donde salen
   los datos; las llamadas del cliente quedan iguales.

   Errores con el cuerpo uniforme del doc §10.1.

   `dynamic = 'force-dynamic'`: desde que el estimado mira el saldo de la
   sesion, la respuesta depende de QUIEN pregunta. Un route handler que Next
   decidiera cachear le serviria el saldo de una persona a otra (§6.6). Leer
   cookies ya lo vuelve dinamico, pero esto lo deja escrito y no depende de
   que el proximo cambio siga leyendolas.
   ========================================================================= */

export const dynamic = 'force-dynamic';

/**
 * Cabeceras de toda respuesta del BFF.
 *
 * `force-dynamic` le dice a Next que no prerenderice, pero NO pone cabeceras de
 * cache en la respuesta. Hoy la unica ruta que depende de la sesion es un POST
 * y ningun cache compartido guarda POST, asi que es inocuo — pero el primer GET
 * con datos de sesion que se agregue aca (el saldo, el historial de corridas,
 * T-7.2) naceria cacheable por defecto detras de un CDN, y le serviria el saldo
 * de una persona a otra. Mas barato dejarlo cerrado ahora que acordarse despues.
 */
const NO_STORE = {
  'cache-control': 'private, no-store, max-age=0, must-revalidate',
  vary: 'Cookie',
};

/**
 * `details` se filtra antes de salir: `cause` lleva el `String(err)` del fallo
 * de fetch, que puede traer la URL interna de la API. Al navegador va lo que le
 * sirve (los `issues` de una validacion), no el stack.
 */
function safeDetails(details?: Record<string, unknown>) {
  if (!details) return undefined;
  const { cause, ...rest } = details;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

function errorResponse(err: unknown) {
  if (err instanceof AsLabApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: safeDetails(err.details) } },
      { status: err.status, headers: NO_STORE },
    );
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: {
          code: ERR.VALIDATION_ERROR,
          message: 'Hay campos invalidos.',
          details: { issues: err.issues },
        },
      },
      { status: 422, headers: NO_STORE },
    );
  }
  // Doc RNF-USA-03: nunca "Internal error" a secas.
  console.error('[bff] error no manejado', err);
  return NextResponse.json(
    {
      error: {
        code: ERR.UNEXPECTED_ERROR,
        message: 'Algo fallo de nuestro lado. Volve a intentar en unos segundos.',
      },
    },
    { status: 500, headers: NO_STORE },
  );
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = new URL(request.url);

  try {
    if (path[0] === 'scrapers' && path.length === 1) {
      const list = await getScrapers({
        q: url.searchParams.get('q') ?? undefined,
        category: url.searchParams.get('category') ?? undefined,
        type: url.searchParams.get('type') ?? undefined,
        provider: url.searchParams.get('provider') ?? undefined,
      });
      return NextResponse.json(list, { headers: NO_STORE });
    }

    if (path[0] === 'scrapers' && path.length === 2) {
      const scraper = await getScraper(path[1]);
      if (!scraper) {
        return NextResponse.json(
          { error: { code: ERR.NOT_FOUND, message: 'Ese scraper no existe.' } },
          { status: 404, headers: NO_STORE },
        );
      }
      return NextResponse.json(scraper, { headers: NO_STORE });
    }

    return NextResponse.json(
      { error: { code: ERR.NOT_FOUND, message: `El BFF no expone GET /${path.join('/')}.` } },
      { status: 404, headers: NO_STORE },
    );
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;

  try {
    const body = await request.json().catch(() => ({}));

    if (path.join('/') === 'runs/estimate') {
      const input = z
        .object({ scraper_slug: z.string().min(1), max_records_total: z.number().int().positive() })
        .parse(body);

      // El token se lee ACA, en el borde, y se le pasa al gateway como
      // argumento. El gateway no sabe que existen las cookies (§6.6).
      const session = await getSession();
      return NextResponse.json(
        await estimateRun(input.scraper_slug, input.max_records_total, session?.token),
        { headers: NO_STORE },
      );
    }

    if (path.join('/') === 'runs') {
      const input = createRunSchema.parse(body);
      return NextResponse.json(await createRun(input), { status: 201, headers: NO_STORE });
    }

    return NextResponse.json(
      { error: { code: ERR.NOT_FOUND, message: `El BFF no expone POST /${path.join('/')}.` } },
      { status: 404, headers: NO_STORE },
    );
  } catch (err) {
    return errorResponse(err);
  }
}
