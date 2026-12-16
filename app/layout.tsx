import './globals.css';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';

/* Mismas fuentes que autoscraping.com, para que el texto de AS Lab y el del
   sitio se vean como de la misma casa. Inter para cuerpo, JetBrains Mono para
   todo lo que es dato: slugs, campos de input, valores de resultado. */
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-inter',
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
    <html lang={lang}>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans`}>
        {children}
      </body>
    </html>
  );
}
