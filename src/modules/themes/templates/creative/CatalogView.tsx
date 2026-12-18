/* eslint-disable @next/next/no-img-element */
import type { CatalogThemeProps } from '../../types';
import { STOCK_STATUS_LABELS, formatPublicPriceText, toTelHref } from '../../shared/format';

const STOCK_TAG_STYLES = {
  AVAILABLE: 'bg-teal-400/15 text-teal-200 ring-1 ring-teal-400/30',
  OUT_OF_STOCK: 'bg-rose-400/15 text-rose-200 ring-1 ring-rose-400/30',
  COMING_SOON: 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-400/30',
} as const;

export function CreativeCatalogView({ catalog }: CatalogThemeProps) {
  const { business, products, productLayout } = catalog;
  const hasContactInfo = Boolean(business.phone || business.address || business.website);

  return (
    <div className="min-h-screen bg-indigo-950 text-slate-100">
      <header className="relative overflow-hidden border-b border-indigo-800/70 bg-gradient-to-l from-indigo-900 via-violet-950 to-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            {business.logoUrl ? (
              <div className="flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-lg ring-2 ring-violet-400/40">
                <img
                  src={business.logoUrl}
                  alt={business.name}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : null}
            <div>
              <span className="inline-block rounded-full bg-violet-500/20 px-3 py-0.5 text-xs font-semibold text-violet-200 ring-1 ring-violet-400/30">
                ویترین محصولات
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {business.name}
              </h1>
            </div>
          </div>

          {hasContactInfo ? (
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="rounded-xl bg-white/10 px-3.5 py-2 font-medium text-white backdrop-blur transition hover:bg-white/20"
                >
                  {business.phone}
                </a>
              ) : null}
              {business.website ? (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-rose-500 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-rose-400"
                >
                  ورود به سایت
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {products.length === 0 ? (
          <div className="rounded-2xl border border-indigo-800 bg-indigo-900/50 p-10 text-center">
            <p className="text-base font-medium text-indigo-100">
              هنوز محصول فعالی در این کاتالوگ ثبت نشده است.
            </p>
          </div>
        ) : productLayout === 'list' ? (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:gap-4">
            {products.map((product) => (
              <article
                key={product.id}
                className="group flex flex-row overflow-hidden rounded-2xl border border-indigo-800/80 bg-indigo-900/55 shadow-md transition hover:border-violet-400/60"
              >
                <div className="h-28 w-28 shrink-0 bg-white p-2.5 sm:h-32 sm:w-32 sm:p-3">
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3.5 sm:p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-bold text-white sm:text-base">
                        {product.name}
                      </h2>
                      <span
                        className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-semibold sm:text-xs ${STOCK_TAG_STYLES[product.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-indigo-200 sm:text-sm">
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between border-t border-indigo-800/80 pt-2">
                    <span className="text-[11px] text-indigo-300 sm:text-xs">قیمت</span>
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? 'text-sm font-bold text-rose-300 sm:text-base'
                          : 'text-xs font-semibold text-violet-200 sm:text-sm'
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
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-indigo-800/80 bg-indigo-900/55 shadow-lg transition hover:border-violet-400/60"
              >
                <div className="aspect-square w-full bg-white p-4">
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold text-white">{product.name}</h2>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-0.5 text-xs font-semibold ${STOCK_TAG_STYLES[product.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-indigo-200">
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between border-t border-indigo-800/80 pt-3">
                    <span className="text-xs text-indigo-300">قیمت</span>
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? 'text-base font-bold text-rose-300'
                          : 'text-sm font-semibold text-violet-200'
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

      {business.address ? (
        <footer className="border-t border-indigo-900 bg-slate-950/60">
          <div className="mx-auto max-w-6xl px-4 py-5 text-center text-xs text-indigo-200 sm:text-sm">
            نشانی: {business.address}
          </div>
        </footer>
      ) : null}
    </div>
  );
}
