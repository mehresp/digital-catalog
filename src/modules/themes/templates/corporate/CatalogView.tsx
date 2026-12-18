/* eslint-disable @next/next/no-img-element */
import type { CatalogThemeProps } from '../../types';
import { STOCK_STATUS_LABELS, formatPublicPriceText, toTelHref } from '../../shared/format';

const STOCK_BADGE_STYLES = {
  AVAILABLE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  OUT_OF_STOCK: 'border-rose-200 bg-rose-50 text-rose-800',
  COMING_SOON: 'border-amber-200 bg-amber-50 text-amber-800',
} as const;

export function CorporateCatalogView({ catalog }: CatalogThemeProps) {
  const { business, products, productLayout } = catalog;
  const hasContactInfo = Boolean(business.phone || business.address || business.website);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            {business.logoUrl ? (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-700 bg-white p-1.5">
                <img
                  src={business.logoUrl}
                  alt={business.name}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : null}
            <div>
              <p className="text-xs font-medium text-slate-300">کاتالوگ رسمی محصولات</p>
              <h1 className="mt-1 text-xl font-bold sm:text-2xl">{business.name}</h1>
            </div>
          </div>

          {hasContactInfo ? (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-200 sm:justify-end">
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium transition hover:bg-slate-700"
                >
                  {business.phone}
                </a>
              ) : null}
              {business.website ? (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium transition hover:bg-slate-700"
                >
                  وب‌سایت رسمی
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {products.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
            <p className="text-base font-medium text-slate-700">
              هنوز محصول فعالی در این کاتالوگ ثبت نشده است.
            </p>
          </div>
        ) : productLayout === 'list' ? (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:gap-4">
            {products.map((product) => (
              <article
                key={product.id}
                className="flex flex-row overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300"
              >
                <div className="h-28 w-28 shrink-0 border-l border-slate-100 bg-white p-2.5 sm:h-32 sm:w-32 sm:p-3">
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3.5 sm:p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                        {product.name}
                      </h2>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium sm:text-xs ${STOCK_BADGE_STYLES[product.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="border-t border-slate-100 pt-2">
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? 'text-sm font-bold text-slate-900 sm:text-base'
                          : 'text-xs font-semibold text-slate-700 sm:text-sm'
                      }
                    >
                      {formatPublicPriceText(product.price)}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300"
              >
                <div className="aspect-square w-full border-b border-slate-100 bg-white p-4">
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-bold text-slate-900">{product.name}</h2>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${STOCK_BADGE_STYLES[product.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? 'text-base font-bold text-slate-900'
                          : 'text-sm font-semibold text-slate-700'
                      }
                    >
                      {formatPublicPriceText(product.price)}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {hasContactInfo ? (
        <footer className="mt-10 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span className="font-semibold text-slate-800">{business.name}</span>
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
              {business.address ? <span>نشانی: {business.address}</span> : null}
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="font-medium text-slate-800 hover:underline"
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
