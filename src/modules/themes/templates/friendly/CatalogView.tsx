/* eslint-disable @next/next/no-img-element */
import type { CatalogThemeProps } from '../../types';
import { STOCK_STATUS_LABELS, formatPublicPriceText, toTelHref } from '../../shared/format';

const STOCK_PILL_STYLES = {
  AVAILABLE: 'bg-emerald-100 text-emerald-800',
  OUT_OF_STOCK: 'bg-rose-100 text-rose-800',
  COMING_SOON: 'bg-amber-100 text-amber-900',
} as const;

export function FriendlyCatalogView({ catalog }: CatalogThemeProps) {
  const { business, products, productLayout } = catalog;
  const hasContactInfo = Boolean(business.phone || business.address || business.website);

  return (
    <div className="min-h-screen bg-amber-50/50 text-stone-900">
      <header className="bg-gradient-to-b from-amber-100/80 to-amber-50/20 px-4 pb-6 pt-8 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
          {business.logoUrl ? (
            <div className="mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-amber-200 bg-white p-2 shadow-sm">
              <img
                src={business.logoUrl}
                alt={business.name}
                className="h-full w-full object-contain"
              />
            </div>
          ) : null}

          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{business.name}</h1>

          {hasContactInfo ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm">
              {business.phone ? (
                <a
                  href={toTelHref(business.phone)}
                  dir="ltr"
                  className="rounded-full bg-white px-4 py-1.5 font-medium text-amber-900 shadow-xs ring-1 ring-amber-200 transition hover:bg-amber-50"
                >
                  {business.phone}
                </a>
              ) : null}
              {business.website ? (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-amber-600 px-4 py-1.5 font-medium text-white shadow-xs transition hover:bg-amber-700"
                >
                  مشاهده وب‌سایت
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {products.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-amber-100">
            <p className="text-base font-medium text-stone-700">
              هنوز محصول فعالی در این کاتالوگ ثبت نشده است.
            </p>
          </div>
        ) : productLayout === 'list' ? (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:gap-4">
            {products.map((product) => (
              <article
                key={product.id}
                className="flex flex-row items-stretch gap-3.5 overflow-hidden rounded-2xl bg-white p-3 shadow-xs ring-1 ring-amber-100 transition hover:shadow-md sm:p-3.5"
              >
                <div className="h-26 w-26 shrink-0 overflow-hidden rounded-xl bg-stone-50 p-2 sm:h-30 sm:w-30">
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-bold text-stone-900 sm:text-base">
                        {product.name}
                      </h2>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:px-2.5 sm:text-xs ${STOCK_PILL_STYLES[product.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-stone-600 sm:text-sm">
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-xl bg-amber-50 px-3 py-1.5">
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? 'text-sm font-bold text-amber-950 sm:text-base'
                          : 'text-xs font-semibold text-amber-900 sm:text-sm'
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
                className="flex flex-col overflow-hidden rounded-3xl bg-white p-4 shadow-sm ring-1 ring-amber-100 transition hover:shadow-md"
              >
                <div className="aspect-square w-full overflow-hidden rounded-2xl bg-stone-50 p-3">
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-bold text-stone-900">{product.name}</h2>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STOCK_PILL_STYLES[product.stockStatus]}`}
                      >
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-600">
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-center">
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? 'text-base font-bold text-amber-950'
                          : 'text-sm font-semibold text-amber-900'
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
        <footer className="mx-auto mt-8 max-w-5xl px-4 pb-8 text-center text-xs text-stone-600 sm:text-sm">
          <div className="rounded-2xl bg-white/80 px-4 py-3 ring-1 ring-amber-100">
            نشانی: {business.address}
          </div>
        </footer>
      ) : null}
    </div>
  );
}
