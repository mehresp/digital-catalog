/* eslint-disable @next/next/no-img-element */
import type { CatalogThemeProps } from '../../types';
import { CatalogInteractiveShell } from '../../shared/CatalogInteractiveShell';
import { InstagramProfileAction } from '../../shared/InstagramProfileAction';
import { toTelHref } from '../../shared/format';
import { getActiveInstagramConfig } from '../../shared/instagram-config';

const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR');

export function CorporateCatalogView({ catalog }: CatalogThemeProps) {
  const { business, products, productLayout } = catalog;
  const hasContactInfo = Boolean(business.phone || business.address || business.website);
  const instagram = getActiveInstagramConfig();
  const hasHeaderActions = Boolean(business.phone || business.website || instagram);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#060913] bg-tech-grid-dark text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(37,99,235,0.28),rgba(56,189,248,0.08)_45%,transparent_75%)]"
      />

      <header className="relative border-b border-slate-800/90 bg-[#080d1a]/82 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-l from-transparent via-blue-500 to-transparent opacity-90"
        />
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-blue-500/35 bg-gradient-to-b from-white to-slate-100 p-2 shadow-[0_0_28px_-8px_rgba(37,99,235,0.55)] sm:h-18 sm:w-18">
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
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
                    کاتالوگ دیجیتال محصولات
                  </span>
                  {products.length > 0 ? (
                    <span className="rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                      {NUMBER_FORMATTER.format(products.length)} محصول
                    </span>
                  ) : null}
                </div>
                <h1 className="mt-2 truncate text-xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {business.name}
                </h1>
              </div>
            </div>

            {hasHeaderActions ? (
              <div className="flex flex-wrap items-center gap-2.5 text-xs sm:justify-end sm:text-sm">
                {business.phone ? (
                  <a
                    href={toTelHref(business.phone)}
                    dir="ltr"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700/90 bg-[#0d162a]/90 px-3.5 py-2 font-semibold text-slate-100 transition hover:border-blue-500/60 hover:bg-blue-600/15 hover:text-sky-200"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4 text-sky-400"
                      aria-hidden="true"
                    >
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    <span>{business.phone}</span>
                  </a>
                ) : null}
                <InstagramProfileAction businessName={business.name} variant="obsidian" />
                {business.website ? (
                  <a
                    href={business.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-blue-500/50 bg-blue-600 px-4 py-2 font-semibold text-white shadow-[0_0_24px_-6px_rgba(37,99,235,0.8)] transition hover:bg-blue-500"
                  >
                    <span>وب‌سایت رسمی</span>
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

          {business.address ? (
            <div className="mt-4 flex items-center gap-2 border-t border-slate-800/70 pt-3.5 text-xs text-slate-400 sm:text-sm">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 shrink-0 text-sky-400"
                aria-hidden="true"
              >
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <span>{business.address}</span>
            </div>
          ) : null}
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <CatalogInteractiveShell
          business={business}
          products={products}
          initialLayout={productLayout}
          variant="obsidian"
        />
      </main>

      <footer className="relative mt-10 border-t border-slate-800/90 bg-[#070b16]/90">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-sm">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.9)]" />
            <span className="font-bold text-slate-100">{business.name}</span>
          </div>
          {hasContactInfo ? (
            <div className="flex flex-wrap items-center gap-4">
              {business.address ? <span>{business.address}</span> : null}
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="font-semibold text-sky-300 transition hover:text-sky-200 hover:underline"
                >
                  {business.phone}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
