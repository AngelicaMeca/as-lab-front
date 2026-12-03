import { NextResponse } from 'next/server';
import { createRun, estimateRun, getScraper, getScrapers } from '@/lib/api/server';
import { createRunSchema } from '@/lib/contract/runs';
import { AsLabApiError } from '@/lib/contract/errors';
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

function errorResponse(err: unknown) {
  if (err instanceof AsLabApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status },
    );
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Hay campos invalidos.',
          details: { issues: err.issues },
        },
      },
      { status: 422 },
    );
  }
  // Doc RNF-USA-03: nunca "Internal error" a secas.
  console.error('[bff] error no manejado', err);
  return NextResponse.json(
    {
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Algo fallo de nuestro lado. Volve a intentar en unos segundos.',
      },
    },
    { status: 500 },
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
      return NextResponse.json(list);
    }

    if (path[0] === 'scrapers' && path.length === 2) {
      const scraper = await getScraper(path[1]);
      if (!scraper) {
        return NextResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Ese scraper no existe.' } },
          { status: 404 },
        );
      }
      return NextResponse.json(scraper);
    }

    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: `El BFF no expone GET /${path.join('/')}.` } },
      { status: 404 },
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
      );
    }

    if (path.join('/') === 'runs') {
      const input = createRunSchema.parse(body);
      return NextResponse.json(await createRun(input), { status: 201 });
    }

    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: `El BFF no expone POST /${path.join('/')}.` } },
      { status: 404 },
    );
  } catch (err) {
    return errorResponse(err);
  }
}
