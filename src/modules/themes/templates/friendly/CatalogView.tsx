/* eslint-disable @next/next/no-img-element */
import type { CatalogThemeProps } from '../../types';
import { CatalogInteractiveShell } from '../../shared/CatalogInteractiveShell';
import { InstagramProfileAction } from '../../shared/InstagramProfileAction';
import { toTelHref } from '../../shared/format';
import { getActiveInstagramConfig } from '../../shared/instagram-config';

const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR');

export function FriendlyCatalogView({ catalog }: CatalogThemeProps) {
  const { business, products, productLayout } = catalog;
  const hasContactInfo = Boolean(business.phone || business.address || business.website);
  const instagram = getActiveInstagramConfig();
  const hasHeaderActions = Boolean(business.phone || business.website || instagram);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#f8fafc] bg-tech-grid-light text-[#090d16]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-12%,rgba(37,99,235,0.14),rgba(56,189,248,0.05)_50%,transparent_78%)]"
      />

      <header className="relative border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-l from-transparent via-blue-600 to-transparent opacity-80"
        />
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-7 text-center sm:px-6 sm:py-9">
          <div className="mb-3.5 flex h-18 w-18 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_10px_28px_-12px_rgba(37,99,235,0.28)] sm:h-20 sm:w-20">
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

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-0.5 text-[11px] font-semibold text-blue-700">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              کاتالوگ دیجیتال محصولات
            </span>
            {products.length > 0 ? (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                {NUMBER_FORMATTER.format(products.length)} محصول
              </span>
            ) : null}
          </div>

          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#090d16] sm:text-3xl">
            {business.name}
          </h1>

          {hasHeaderActions ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm">
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-800 shadow-xs transition hover:border-blue-400 hover:text-blue-700"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 text-blue-600"
                    aria-hidden="true"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{business.phone}</span>
                </a>
              ) : null}
              <InstagramProfileAction businessName={business.name} variant="arctic" />
              {business.website ? (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-blue-600 bg-blue-600 px-4 py-2 font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.7)] transition hover:bg-blue-700"
                >
                  <span>مشاهده وب‌سایت</span>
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

      <main className="relative mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <CatalogInteractiveShell
          business={business}
          products={products}
          initialLayout={productLayout}
          variant="arctic"
        />
      </main>

      {hasContactInfo ? (
        <footer className="relative mx-auto mt-8 max-w-6xl px-4 pb-8 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-5 py-4 text-center text-xs text-slate-600 shadow-xs sm:flex-row sm:text-sm">
            <span className="font-bold text-[#090d16]">{business.name}</span>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {business.address ? <span>نشانی: {business.address}</span> : null}
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="font-semibold text-blue-700 hover:underline"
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
