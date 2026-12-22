import './globals.css';
import type { Metadata } from 'next';
import { Inter, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';

/* Mismas fuentes que autoscraping.com, para que el texto de AS Lab y el del
   sitio se vean como de la misma casa. Inter para cuerpo, JetBrains Mono para
   todo lo que es dato: slugs, campos de input, valores de resultado.

   La tercera, Instrument Serif, NO viene de la web comercial: entra solo para
   el acento del titular del hero. Es una display, no una familia de texto, y
   se usa en un lugar y un tamano. Si algun dia aparece en un parrafo, el
   problema es ese uso, no la fuente. */
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-inter',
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
       no es cosmetico. `@theme` define `--font-sans: var(--font-inter), ...`
       sobre `:root`, que es este `html`. Una custom property se resuelve en
       el elemento donde se declara: con `--font-inter` declarada un nivel
       mas abajo, la referencia no existia al resolver `:root`,
       `--font-sans` quedaba invalida (cadena vacia) y el `body` heredaba
       ese vacio. La utilidad `font-sans` de Tailwind caia entonces a su
       stack del sistema, asi que Inter no se aplicaba en ninguna parte de
       la app. Medido en el navegador: `--color-brand-navy` resolvia bien y
       `--font-sans` daba '' estando las dos en la MISMA regla `:root`.
       `font-sans` se queda en el `body`: esa es la que aplica la familia. */
    <html lang={lang} className={`${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans">
        {children}
      </body>
    </html>
  );
}
