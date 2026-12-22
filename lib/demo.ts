import 'server-only';

/* ============================================================================
   MODO DEMO DE UI — SESION Y SALDO FICTICIOS, SIN BACKEND
   ----------------------------------------------------------------------------
   Existe para una sola cosa: poder mirar y probar la zona app (el riel con el
   saldo, el encabezado de cuenta, el resumen) sin levantar MySQL ni el backend
   en Docker. Es para trabajo de UX/UI, no para desarrollar features de datos.

   ── POR QUE ESTO NO CONTRADICE LA REGLA DE NO INVENTAR DATOS ───────────────

   El resto del front es deliberadamente seco en fixtures: `getRunHistory`
   devuelve una pagina vacia y `createRun` tira 501, porque una pantalla de
   historial que se ve igual de llena con backend y sin el es una mentira sobre
   el estado del sistema.

   Eso sigue igual. Este modo NO inventa corridas, ni facturas, ni resultados:
   no toca ninguna pantalla que afirme algo sobre datos extraidos. Pone una
   sesion y un saldo, que es lo minimo para que las pantallas de cuenta se
   puedan ver pobladas. Y no lo hace en silencio: la zona app ya muestra el
   aviso `provisional`, al que se le agrega una linea cuando este modo esta
   encendido (ver `t.provisional.demo`).

   ── LAS DOS GUARDAS, Y QUE ES LO QUE ACOTAN ───────────────────────────────

   Esto fabrica una sesion sin que ninguna API verifique nada. Si llegara a
   encenderse en un entorno real, cualquiera entraria escribiendo un email.
   Por eso hacen falta las dos a la vez:

     1. `NODE_ENV !== 'production'` — no se puede encender en un build de
        produccion ni equivocandose. Es la que de verdad protege.
     2. `AS_LAB_DEMO_UI === '1'` — explicita. No se enciende por omision ni
        por el solo hecho de no tener backend.

   Hubo una tercera, "solo en modo fixtures", y se saco a proposito: obligaba
   a elegir entre entrar a la UI y ver el catalogo real, que son dos cosas que
   no tienen por que estar atadas. El catalogo es publico y no lleva token.

   Lo que la reemplaza es mas preciso y vive en `lib/api/server.ts`: una
   sesion demo no puede TOCAR datos del backend. `authedMode` desvia toda
   peticion que lleve un token demo, asi que el saldo es ficticio pero el
   historial y las compras quedan vacios en vez de inventados. Una sesion
   ficticia sigue sin poder pisar una real: lo que no haga falta token para
   leerlo, lo sigue sirviendo el backend.
   ========================================================================= */

/** Saldo que ve la sesion demo, en la unidad cruda de la API (hoy creditos). */
export const DEMO_CREDITS = 4_900_000;

/**
 * Nombre del plan que acompana al saldo.
 *
 * Sale del seed del backend (`cc_plans`), no de una idea nuestra sobre que
 * planes deberia haber: cuales existen y cuanto valen es la Q2, de Francisco.
 * Copiar un nombre que ya esta en la base no decide nada; inventar uno si.
 */
export const DEMO_PLAN = 'Starter';

/**
 * Guardas 1 y 2. La 3 (modo fixtures) la agrega quien llama.
 *
 * Se lee en cada llamada y no se cachea en un modulo: en dev, Next recarga
 * modulos y una constante calculada al importar puede quedar vieja respecto
 * del `.env.local`.
 */
export function demoUiRequested(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.AS_LAB_DEMO_UI === '1';
}

/**
 * `true` si el token es uno de los que fabrica `makeDemoToken`.
 *
 * Vive aca, al lado de quien lo emite, para que las dos mitades no se
 * desincronicen: si cambia la forma del token, cambian juntas.
 *
 * Se miran las tres marcas y alcanza con una: el header por si algun dia
 * cambia el payload, y el payload por si cambia el header.
 */
export function isDemoToken(token: string): boolean {
  const [rawHeader, rawPayload, signature] = token.split('.');
  if (!rawHeader || !rawPayload) return false;
  if (signature === 'demo') return true;

  const leer = (parte: string): Record<string, unknown> | null => {
    try {
      const v: unknown = JSON.parse(Buffer.from(parte, 'base64url').toString('utf8'));
      return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  if (leer(rawPayload)?.demo === true) return true;
  return leer(rawHeader)?.alg === 'none';
}

/**
 * Un JWT con la forma que espera `readToken`, para que el modo demo entre por
 * el mismo camino que una sesion real: la action lo guarda en la cookie
 * `httpOnly` igual que al token del backend, y `getSessionStatus` lo lee sin
 * saber de donde salio. Asi `lib/auth/session.ts` NO tiene ninguna rama de
 * demo: menos codigo que pueda portarse distinto en produccion.
 *
 * No esta firmado, y no hace falta: el front nunca verifica la firma (no tiene
 * la clave del backend ni deberia). Lo que sostiene eso esta documentado en
 * `session.ts`: el payload se usa para MOSTRAR, nunca para autorizar.
 *
 * `alg: 'none'` y la firma literal `demo` son a proposito: si este token
 * aparece en un log o en una cookie, se ve de una que no es del backend.
 */
export function makeDemoToken(email: string, hours = 12): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const header = b64({ alg: 'none', typ: 'JWT' });
  const payload = b64({
    sub: email,
    exp: Math.floor(Date.now() / 1000) + hours * 3600,
    demo: true,
  });
  return `${header}.${payload}.demo`;
}
