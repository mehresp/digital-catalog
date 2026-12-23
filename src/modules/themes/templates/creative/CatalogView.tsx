/* eslint-disable @next/next/no-img-element */
import type { CatalogThemeProps } from '../../types';
import { CatalogInteractiveShell } from '../../shared/CatalogInteractiveShell';
import { InstagramProfileAction } from '../../shared/InstagramProfileAction';
import { toTelHref } from '../../shared/format';
import { getActiveInstagramConfig } from '../../shared/instagram-config';

const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR');

export function CreativeCatalogView({ catalog }: CatalogThemeProps) {
  const { business, products, productLayout } = catalog;
  const hasContactInfo = Boolean(business.phone || business.address || business.website);
  const instagram = getActiveInstagramConfig();
  const hasHeaderActions = Boolean(business.phone || business.website || instagram);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f2f6fc] bg-tech-dots-light text-[#0a1020]">
      <header className="relative overflow-hidden border-b border-blue-500/25 bg-[#050811] bg-tech-grid-dark text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-blue-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-64 w-96 rounded-full bg-sky-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-l from-blue-600 via-sky-400 to-blue-700"
        />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-10">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-sky-400/40 bg-white p-2 shadow-[0_0_32px_-8px_rgba(56,189,248,0.55)] sm:h-18 sm:w-18">
              {business.logoUrl ? (
                <img
                  src={business.logoUrl}
                  alt={business.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-8 w-8 text-blue-600"
                  aria-hidden="true"
                >
                  <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" />
                  <path d="m3 7 9 5 9-5M12 22V12" />
                </svg>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                  ویترین محصولات
                </span>
                {products.length > 0 ? (
                  <span className="rounded-md border border-white/15 bg-white/8 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                    {NUMBER_FORMATTER.format(products.length)} محصول
                  </span>
                ) : null}
              </div>
              <h1 className="mt-2 truncate text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {business.name}
              </h1>
            </div>
          </div>

          {hasHeaderActions ? (
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 font-semibold text-white backdrop-blur transition hover:border-sky-400/50 hover:bg-white/15"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 text-sky-300"
                    aria-hidden="true"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{business.phone}</span>
                </a>
              ) : null}
              <InstagramProfileAction businessName={business.name} variant="cyber" />
              {business.website ? (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-500/50 bg-blue-600 px-4 py-2 font-semibold text-white shadow-[0_0_24px_-4px_rgba(37,99,235,0.85)] transition hover:bg-blue-500"
                >
                  <span>ورود به سایت</span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <CatalogInteractiveShell
          business={business}
          products={products}
          initialLayout={productLayout}
          variant="cyber"
        />
      </main>

      {hasContactInfo ? (
        <footer className="mt-10 border-t border-slate-800 bg-[#050811] text-slate-300">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs sm:flex-row sm:px-6 sm:text-sm">
            <span className="font-bold text-white">{business.name}</span>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {business.address ? <span>نشانی: {business.address}</span> : null}
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="font-semibold text-sky-300 hover:underline"
                >
                  {business.phone}
                </a>
              ) : null}
            </div>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
