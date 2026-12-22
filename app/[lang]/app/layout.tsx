import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { apiMode, getBalance } from '@/lib/api/server';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
import { getSessionStatus } from '@/lib/auth/session';
import { demoUiRequested } from '@/lib/demo';
import { AppShell, type ShellCopy } from '@/components/app/shell';

/**
 * Zona APP. Doc EP-7.
 *
 * Dos cosas de fondo, y no son de estilo:
 *
 *   1. NO lleva `data-zone="public"`, asi que hereda las superficies claras y
 *      sobrias que globals.css define por defecto. La zona publica se pinta
 *      oscura con los tokens de marca; esta tiene que poder leerse ocho horas
 *      seguidas.
 *   2. NO EXIGE SESION TODAVIA. Antes redirigia al login y eso quedo
 *      desactivado a pedido: el login todavia no entra en esta parte y no hay
 *      usuario de prueba con el que entrar.
 *
 *      Lo que eso significa, exactamente, porque no es "ahora todo funciona
 *      sin cuenta": la grilla de sitios y los scrapers de cada sitio salen
 *      del CATALOGO, que es publico, y se ven enteros. El saldo, el
 *      historial, las facturas y los packs los pide la v1 con un JWT de
 *      usuario, asi que sin sesion devuelven 401 y cada pantalla lo dice en
 *      vez de pintar ceros.
 *
 *      Para volver a exigirla: devolver el `redirect` de abajo. El login y la
 *      cookie httpOnly siguen funcionando (EP-6); lo unico que se saco es la
 *      puerta.
 */
export const dynamic = 'force-dynamic';

export default async function AppZoneLayout({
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

  const status = await getSessionStatus();

  // Sin sesion (o con una vencida) el shell se arma igual, con el panel de
  // cuenta en su estado "sin sesion". Antes aca iba
  // `if (status.state !== 'active') redirect(...)`.
  const session = status.state === 'active' ? status.session : null;

  let credits: number | null = null;
  let plan: string | null = null;

  try {
    if (session) {
      const balance = await getBalance(session.token);
      credits = balance.credits;
      plan = balance.plan;
    }
  } catch (err) {
    // Un 401/403 con token es la UNICA forma de enterarse de que la sesion ya
    // no vale: el front solo puede leer el `exp`, y el backend invalida ademas
    // por `token_version` (cambio de contrasena) y por cuenta desactivada.
    // Aca si se echa, a diferencia del navbar publico: esta zona entera
    // depende de la sesion, y cada pantalla de abajo iba a fallar igual.
    // Una sesion que la API rechaza se trata como no tenerla: el shell sigue
    // y las pantallas de cuenta lo dicen. Antes aca se redirigia al login.
    if (err instanceof AsLabApiError && err.code === ERR.SESSION_REJECTED) {
      console.error('[app] la API rechazo la sesion');
    }
    // Que la API de creditos falle NO es motivo para echar a nadie: la sesion
    // sigue y el saldo viaja sin informar. Pero se registra.
    const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
    console.error(`[app] no se pudo leer el saldo de la sesion (${code})`);
  }

  // Hay DOS cosas que pueden ser ficticias y son independientes: los datos del
  // catalogo (fixtures) y la sesion con su saldo (modo demo). Con backend real
  // el catalogo es de verdad y la sesion puede no serlo, asi que el aviso se
  // arma sumando solo las partes que de hecho aplican. Si se mostrara el aviso
  // de fixtures con backend real diria algo falso sobre el catalogo; si no se
  // mostrara nada con sesion demo, el saldo ficticio pasaria por real.
  const avisos = [
    mode === 'fixtures' ? t.provisional.body : null,
    demoUiRequested() ? t.provisional.demo : null,
  ].filter(Boolean);

  const notice = avisos.length
    ? { label: t.provisional.label, body: avisos.join(' ') }
    : null;

  // Los textos del riel se arman aca, acotados: el shell es cliente y todo lo
  // que recibe se serializa en el HTML de cada pantalla. Ver ShellCopy.
  const shell: ShellCopy = {
    brandSuffix: t.app.brandSuffix,
    navOverview: t.app.nav.overview,
    navScrapers: t.app.nav.scrapers,
    navRuns: t.app.nav.runs,
    navSubscription: t.app.nav.subscription,
    navInvoices: t.app.nav.invoices,
    groupWork: t.app.groupWork,
    groupAccount: t.app.groupAccount,
    navSections: t.app.navSections,
    noSession: t.app.noSession,
    noSessionHelp: t.app.noSessionHelp,
    login: t.nav.login,
    openMenu: t.app.openMenu,
    closeMenu: t.app.closeMenu,
    youAre: t.app.youAre,
    credits: t.app.credits,
    creditsUnknown: t.app.creditsUnknown,
    creditsUnit: t.units.credits,
    signedInAs: t.session.signedInAs,
    logout: t.session.logout,
    backToSite: t.app.backToSite,
  };

  return (
    <AppShell
      t={shell}
      lang={lang as Locale}
      session={session ? { email: session.email, credits, plan } : null}
      notice={notice}
    >
      {children}
    </AppShell>
  );
}
