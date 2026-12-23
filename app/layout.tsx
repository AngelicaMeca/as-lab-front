import './globals.css';
import type { Metadata } from 'next';
import { Space_Grotesk, Chivo, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';

/* CUATRO familias, cada una con un trabajo, y ninguna haciendo el de otra.

   Space Grotesk para el cuerpo. Reemplaza a Inter, que era la misma fuente
   que usa autoscraping.com: ese parentesco deliberado se rompio a pedido,
   porque Inter es la sans por defecto de media web y no distinguia a AS Lab
   de nada. Space Grotesk es una grotesque tecnica, con la caja mas angosta y
   terminaciones cortadas, y lee como software de datos en vez de como
   plantilla. Si alguna vez hay que volver a emparentar las dos marcas, esta
   es la linea que se toca.

   OJO con el peso: la familia llega hasta 700 y no tiene 800. Los titulos que
   piden `font-extrabold` se quedan en 700, que es su tope real. El navegador
   lo acota solo y no inventa una negrita sintetica, asi que se ve bien; lo que
   no hay es un escalon por encima del bold. */
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-space-grotesk',
});

/* Chivo para los NUMEROS, y solo para ellos: precios, saldos, creditos,
   cuentas de scrapers. Antes iban en JetBrains Mono, cuyo cero lleva un punto
   en el medio —marca de fuente de editor de codigo, que en un precio se lee
   como suciedad del render—. El cero de Chivo es limpio.

   Ademas trae cifras tabulares de fabrica: los diez digitos miden exactamente
   lo mismo, asi que una columna de precios alinea sola. (Las clases siguen
   escribiendo `tabular-nums`, que es lo que marca cual es un numero y cual un
   identificador; ver globals.css.) */
const chivo = Chivo({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-chivo',
});

/* Un solo peso (400) y los dos estilos: la familia no tiene bold de verdad,
   y pedirle uno al navegador le pone negrita sintetica, que en una cursiva
   grande se ve como un borron. Por eso quien la usa lleva `font-normal`. */
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-instrument-serif',
});

/* JetBrains Mono se queda, pero ya NO toca un numero: ahora cubre lo que de
   verdad necesita ancho fijo —dominios, IDs de corrida, nombres de campo del
   schema, el bloque de curl y el textarea de JSON—. Ahi su cero punteado deja
   de ser un defecto y pasa a ser util, porque es lo que distingue un 0 de una
   O en un identificador que alguien va a copiar a mano. */
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});


export const metadata: Metadata = {
  title: {
    default: 'AUTOScraping Lab | Scrapers a demanda con salud verificada',
    template: '%s | AUTOScraping Lab',
  },
  description:
    'Catalogo de scrapers con salud verificada. Cargas los inputs, ejecutas la corrida y descargas los resultados. Pagas solo por los registros que obtenes.',
  icons: { icon: '/favicon.ico' },
  // Sin indexar mientras el producto no este lanzado. Lo levanta EP-12.
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // El middleware setea x-lang en cada respuesta.
  const lang = (await headers()).get('x-lang') ?? 'es';

  return (
    /* Las variables de next/font van en el `html` y NO en el `body`, y eso
       no es cosmetico. `@theme` define `--font-sans: var(--font-space-grotesk), ...`
       sobre `:root`, que es este `html`. Una custom property se resuelve en
       el elemento donde se declara: con `--font-space-grotesk` declarada un nivel
       mas abajo, la referencia no existia al resolver `:root`,
       `--font-sans` quedaba invalida (cadena vacia) y el `body` heredaba
       ese vacio. La utilidad `font-sans` de Tailwind caia entonces a su
       stack del sistema, asi que la familia no se aplicaba en ninguna parte de
       la app. Medido en el navegador: `--color-brand-navy` resolvia bien y
       `--font-sans` daba '' estando las dos en la MISMA regla `:root`.
       `font-sans` se queda en el `body`: esa es la que aplica la familia. */
    <html lang={lang} className={`${spaceGrotesk.variable} ${chivo.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans">
        {children}
      </body>
    </html>
  );
}
