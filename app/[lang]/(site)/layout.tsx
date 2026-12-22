import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { isLocale, locales, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { apiMode, getBalance } from '@/lib/api/server';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
import { getSessionStatus } from '@/lib/auth/session';
import { Footer, Navbar, type NavSession } from '@/components/site/chrome';

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

/**
 * Chrome de la ZONA PUBLICA: navbar, aviso de modo y footer.
 *
 * Vive en el route group `(site)` y no en `[lang]` a proposito. Cuando estaba
 * en `[lang]`, la zona app quedaba ANIDADA adentro y heredaba tres cosas que
 * no le corresponden:
 *
 *   1. `data-zone="public"`, que en globals.css reasigna las superficies a la
 *      paleta OSCURA de marca. La zona app esta hecha para superficies claras
 *      y densidad alta; renderizaba oscura sin que nadie lo hubiera pedido.
 *   2. El navbar y el footer comerciales, debajo y arriba del riel.
 *   3. El aviso de modo DOS veces: el de aca y el del shell de la app.
 *
 * No se habia visto nunca porque la zona app redirigia al login antes de
 * renderizar. `(site)` no cambia ninguna URL: los paréntesis no entran en la
 * ruta.
 *
 * Este layout lee la cookie de sesion y muestra el email y el saldo, asi que
 * nada debajo de `(site)` puede prerenderizarse.
 *
 * Leer cookies ya lo vuelve dinamico hoy, pero esa invariante queda sostenida
 * por un efecto colateral: el dia que alguien agregue `revalidate` o
 * `generateStaticParams` de slugs a una pagina de abajo (el detalle de scraper
 * es el candidato natural: es publico e indexable), o se active
 * `cacheComponents`, el navbar con el email y el saldo de UNA persona entra en
 * el prerender y se le sirve a TODAS. Es el bug que la §6.6 llama el mas
 * probable de todo esto, y una linea lo cierra.
 */
export const dynamic = 'force-dynamic';

export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);
  const mode = apiMode();

  // ── La sesion, resuelta una vez por request ──────────────────────────────
  // El token se lee aca, en el borde, y lo que baja al navbar es solo el email
  // y el saldo. El JWT no sale de este archivo (§12.1).
  //
  // Si la consulta de saldo falla, la sesion sigue abierta con el saldo sin
  // informar: que la API de creditos este caida no es motivo para echar a
  // alguien ni para mostrarle un 0 que seria mentira.
  const status = await getSessionStatus();
  let navSession: NavSession | null = null;

  if (status.state === 'expired') {
    // La cookie esta pero el token ya vencio. No se puede borrar aca (Next no
    // deja escribir cookies al renderizar), asi que se dice y el boton de
    // salir —que es lo que lo resuelve— queda a mano.
    navSession = { state: 'expired' };
  } else if (status.state === 'active') {
    const { session } = status;
    let credits: number | null = null;
    let expired = false;

    try {
      credits = (await getBalance(session.token)).credits;
    } catch (err) {
      // Un 401/403 aca es la UNICA forma de enterarse de que el token ya no
      // vale: el front solo puede leer el `exp`, y el backend invalida ademas
      // por `token_version` (cambio de contrasena) y por `activo` (cuenta
      // desactivada). Si se traga, una sesion muerta se ve igual que una viva
      // para siempre, con el saldo diciendo "sin informar" y sin ninguna pista.
      if (err instanceof AsLabApiError && err.code === ERR.SESSION_REJECTED) {
        expired = true;
      } else {
        // Que la API de creditos falle NO es motivo para echar a nadie: la
        // sesion sigue y el saldo viaja sin informar. Pero se registra.
        const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
        console.error(`[layout] no se pudo leer el saldo de la sesion (${code})`);
      }
    }

    navSession = expired ? { state: 'expired' } : { state: 'active', email: session.email, credits };
  }

  // Aviso solo con fixtures, donde falta la API entera.
  //
  // El aviso de la v1 ("Catalogo real, salud sin verificar") lo saco el PO el
  // 17/12/2026. Lo que decia NO desaparecio del producto: `health-badge.tsx`
  // sigue marcando "Sin verificar" scraper por scraper cuando
  // `health_source` es `unreported`, que es donde la persona decide si
  // ejecuta o no. Lo que se pierde es el aviso GLOBAL, de cabecera.
  //
  // Lo que eso implica, para que quede dicho: la v1 publica como activo
  // `mercadolibre-pdp`, que la auditoria del 18/11/2026 encontro roto. Sin la
  // banda, quien entra al catalogo no lee de entrada que la salud no esta
  // verificada; lo lee recien en cada scraper. Si alguna vez se quita tambien
  // el badge por scraper, el catalogo pasa a mentir en verde y eso si rompe
  // el principio del catalogo honesto (doc §1.2).
  // El aviso cubre UN caso: que los datos del catalogo sean fixtures. Eso es
  // lo que protege el principio del catalogo honesto (doc §1.2), porque lo ve
  // cualquiera que abra la app.
  //
  // La sesion demo NO lleva aviso, a pedido. Se puede sostener porque
  // `demoUiRequested()` es falso con NODE_ENV=production: el modo no se
  // enciende en un build real, asi que el unico que ve un saldo ficticio es
  // quien puso la bandera en su propio .env y ya sabe que la puso. Si algun
  // dia el modo demo pudiera encenderse en produccion, este aviso vuelve.
  const notice =
    mode === 'fixtures' ? { label: t.provisional.label, body: t.provisional.body } : null;

  return (
     /* data-zone="public" cambia las variables de superficie a la paleta oscura
       de marca (ver app/globals.css). La zona app NO cuelga de este layout
       justamente para no heredarlo: ver la cabecera del archivo. */
    <div data-zone="public" className="min-h-screen bg-[var(--surface)] text-[var(--text)]">
      <Navbar t={t} lang={lang as Locale} session={navSession} />

      {/* Aviso honesto. Un demo que se hace pasar por producto termina en una
          decision tomada sobre datos inventados; una API a medias que se hace
          pasar por completa, igual. Desaparece solo cuando la API cumpla el
          contrato del §10.2 (AS_LAB_API_MODE=v2). */}
      {notice && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-health-degraded/30 bg-health-degraded/15 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-6 py-2.5 text-xs text-white">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--callout-warning-icon)]" aria-hidden />
            <p>
              <strong className="font-semibold">{notice.label}:</strong> {notice.body}
            </p>
          </div>
        </div>
      )}

      {/* El mismo token que usa `.public-field` para estirarse hacia arriba
          (ver app/globals.css). Si se cambia uno sin el otro, vuelve la
          banda oscura detras del navbar. */}
      <main className="pt-[var(--site-header-space)]">{children}</main>

      <Footer t={t} lang={lang as Locale} />
    </div>
  );
}
