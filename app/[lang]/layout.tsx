import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { isLocale, locales, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { usingFixtures } from '@/lib/api/server';
import { Footer, Navbar } from '@/components/site/chrome';

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);

  return (
    /* data-zone="public" cambia las variables de superficie a la paleta oscura
       de marca (ver app/globals.css). La zona app, cuando exista, no lleva este
       atributo y hereda las superficies claras por defecto. */
    <div data-zone="public" className="min-h-screen bg-[var(--surface)] text-[var(--text)]">
      <Navbar t={t} lang={lang as Locale} />

      {/* Aviso honesto: mientras el catalogo sean fixtures, se dice. Un demo
          que se hace pasar por producto termina en una decision tomada sobre
          datos inventados. Desaparece solo cuando AS_LAB_API_URL apunte a la
          API real. */}
      {usingFixtures() && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-health-degraded/30 bg-health-degraded/15 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-6 py-2.5 text-xs text-white">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-health-degraded" aria-hidden />
            <p>
              <strong className="font-semibold">{t.provisional.label}:</strong> {t.provisional.body}
            </p>
          </div>
        </div>
      )}

      <main className="pt-24">{children}</main>

      <Footer t={t} lang={lang as Locale} />
    </div>
  );
}
