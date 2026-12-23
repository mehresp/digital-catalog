'use client';
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
  ProductDisplayLayout,
  PublicBusinessViewModel,
  PublicProductViewModel,
} from '@/modules/catalog';
import { STOCK_STATUS_LABELS, formatPublicPriceText, toTelHref } from './format';

export type CatalogThemeVariant = 'obsidian' | 'arctic' | 'cyber';

type StockFilter = 'ALL' | 'AVAILABLE' | 'COMING_SOON' | 'OUT_OF_STOCK';

const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR');

function formatFaNumber(value: number): string {
  return NUMBER_FORMATTER.format(value);
}

const DARK_STOCK_STYLES = {
  AVAILABLE: {
    badge: 'border-emerald-400/25 bg-emerald-500/12 text-emerald-300',
    dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]',
  },
  OUT_OF_STOCK: {
    badge: 'border-rose-400/25 bg-rose-500/12 text-rose-300',
    dot: 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.65)]',
  },
  COMING_SOON: {
    badge: 'border-sky-400/30 bg-sky-500/12 text-sky-300',
    dot: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]',
  },
} as const;

const LIGHT_STOCK_STYLES = {
  AVAILABLE: {
    badge: 'border-emerald-200/90 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  OUT_OF_STOCK: {
    badge: 'border-rose-200/90 bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
  },
  COMING_SOON: {
    badge: 'border-sky-200/90 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
} as const;

const VARIANT_CLASSES: Record<
  CatalogThemeVariant,
  {
    isDark: boolean;
    controlBar: string;
    pillActive: string;
    pillIdle: string;
    pillCountActive: string;
    pillCountIdle: string;
    searchInput: string;
    searchIcon: string;
    clearBtn: string;
    toggleTrack: string;
    toggleActive: string;
    toggleIdle: string;
    emptyCard: string;
    emptyTitle: string;
    emptySub: string;
    emptyBtn: string;
    gridCard: string;
    listCard: string;
    gridImageFrame: string;
    listImageFrame: string;
    productTitle: string;
    productDesc: string;
    cardFooter: string;
    priceLabel: string;
    fixedPrice: string;
    customPrice: string;
    detailCue: string;
    stockStyles: typeof DARK_STOCK_STYLES | typeof LIGHT_STOCK_STYLES;
    resultHint: string;
  }
> = {
  obsidian: {
    isDark: true,
    controlBar:
      'border border-slate-800/90 bg-[#0b1222]/85 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.8)] backdrop-blur-xl',
    pillActive:
      'border-blue-500/80 bg-blue-600 text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.7)]',
    pillIdle:
      'border-slate-800 bg-[#070d1b] text-slate-300 hover:border-blue-500/40 hover:text-white',
    pillCountActive: 'bg-white/20 text-white',
    pillCountIdle: 'bg-slate-800/90 text-slate-400',
    searchInput:
      'border-slate-800 bg-[#060b16] text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25',
    searchIcon: 'text-slate-500',
    clearBtn: 'text-slate-400 hover:bg-white/10 hover:text-white',
    toggleTrack: 'border-slate-800 bg-[#060b16]',
    toggleActive: 'bg-blue-600 text-white shadow-[0_0_12px_rgba(37,99,235,0.45)]',
    toggleIdle: 'text-slate-400 hover:text-white',
    emptyCard:
      'border border-slate-800/90 bg-[#0b1222]/90 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.8)]',
    emptyTitle: 'text-slate-100',
    emptySub: 'text-slate-400',
    emptyBtn:
      'border border-blue-500/50 bg-blue-600/20 text-blue-200 hover:bg-blue-600 hover:text-white',
    gridCard:
      'border border-slate-800/90 bg-[#0c1324]/92 shadow-[0_12px_32px_-20px_rgba(0,0,0,0.9)] hover:-translate-y-0.5 hover:border-blue-500/55 hover:shadow-[0_18px_42px_-14px_rgba(37,99,235,0.34)]',
    listCard:
      'border border-slate-800/90 bg-[#0c1324]/92 shadow-[0_10px_28px_-20px_rgba(0,0,0,0.9)] hover:border-blue-500/55 hover:shadow-[0_14px_34px_-16px_rgba(37,99,235,0.32)]',
    gridImageFrame: 'border-b border-slate-800/70 bg-gradient-to-b from-white to-slate-100',
    listImageFrame: 'border-l border-slate-800/70 bg-gradient-to-b from-white to-slate-100',
    productTitle: 'text-white group-hover:text-sky-300',
    productDesc: 'text-slate-400',
    cardFooter: 'border-t border-slate-800/80',
    priceLabel: 'text-slate-500',
    fixedPrice: 'text-sky-300',
    customPrice: 'text-blue-200',
    detailCue:
      'border-slate-700/90 bg-slate-900/90 text-slate-300 group-hover:border-blue-500/60 group-hover:text-sky-300',
    stockStyles: DARK_STOCK_STYLES,
    resultHint: 'text-slate-400',
  },
  arctic: {
    isDark: false,
    controlBar:
      'border border-slate-200/90 bg-white/88 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.18)] backdrop-blur-xl',
    pillActive:
      'border-blue-600 bg-blue-600 text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.65)]',
    pillIdle:
      'border-slate-200 bg-slate-50/90 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700',
    pillCountActive: 'bg-white/20 text-white',
    pillCountIdle: 'bg-slate-200/80 text-slate-600',
    searchInput:
      'border-slate-200 bg-slate-50/80 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15',
    searchIcon: 'text-slate-400',
    clearBtn: 'text-slate-400 hover:bg-slate-200/70 hover:text-slate-700',
    toggleTrack: 'border-slate-200 bg-slate-100/90',
    toggleActive: 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200/80',
    toggleIdle: 'text-slate-500 hover:text-slate-800',
    emptyCard: 'border border-slate-200/90 bg-white shadow-xs',
    emptyTitle: 'text-slate-900',
    emptySub: 'text-slate-500',
    emptyBtn: 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white',
    gridCard:
      'border border-slate-200/90 bg-white shadow-[0_8px_24px_-18px_rgba(15,23,42,0.16)] hover:-translate-y-0.5 hover:border-blue-500/50 hover:shadow-[0_18px_38px_-14px_rgba(37,99,235,0.18)]',
    listCard:
      'border border-slate-200/90 bg-white shadow-[0_6px_20px_-16px_rgba(15,23,42,0.15)] hover:border-blue-500/50 hover:shadow-[0_14px_30px_-14px_rgba(37,99,235,0.18)]',
    gridImageFrame: 'border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/90',
    listImageFrame: 'border-l border-slate-100 bg-gradient-to-b from-white to-slate-50/90',
    productTitle: 'text-[#090d16] group-hover:text-blue-700',
    productDesc: 'text-slate-600',
    cardFooter: 'border-t border-slate-100',
    priceLabel: 'text-slate-400',
    fixedPrice: 'text-blue-700',
    customPrice: 'text-slate-800',
    detailCue:
      'border-slate-200 bg-slate-50 text-slate-600 group-hover:border-blue-200 group-hover:bg-blue-50 group-hover:text-blue-700',
    stockStyles: LIGHT_STOCK_STYLES,
    resultHint: 'text-slate-500',
  },
  cyber: {
    isDark: false,
    controlBar:
      'border border-slate-300/80 bg-white/92 shadow-[0_14px_34px_-18px_rgba(10,16,32,0.2)] backdrop-blur-xl',
    pillActive:
      'border-[#0a1020] bg-[#0a1020] text-sky-300 shadow-[0_8px_20px_-8px_rgba(10,16,32,0.6)]',
    pillIdle:
      'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 hover:bg-blue-50/60 hover:text-[#0a1020]',
    pillCountActive: 'bg-sky-400/20 text-sky-200',
    pillCountIdle: 'bg-slate-200/80 text-slate-600',
    searchInput:
      'border-slate-200 bg-[#f6f9fe] text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15',
    searchIcon: 'text-slate-400',
    clearBtn: 'text-slate-400 hover:bg-slate-200/70 hover:text-slate-800',
    toggleTrack: 'border-slate-200 bg-[#f2f6fc]',
    toggleActive: 'bg-[#0a1020] text-sky-300 shadow-xs',
    toggleIdle: 'text-slate-500 hover:text-slate-900',
    emptyCard: 'border border-slate-200 bg-white shadow-sm',
    emptyTitle: 'text-[#0a1020]',
    emptySub: 'text-slate-600',
    emptyBtn:
      'border border-[#0a1020] bg-[#0a1020] text-white hover:bg-blue-600 hover:border-blue-600',
    gridCard:
      'border border-slate-200/95 bg-white shadow-[0_10px_28px_-18px_rgba(10,16,32,0.2)] hover:-translate-y-0.5 hover:border-blue-500/60 hover:shadow-[0_20px_42px_-16px_rgba(37,99,235,0.22)]',
    listCard:
      'border border-slate-200/95 bg-white shadow-[0_8px_24px_-16px_rgba(10,16,32,0.18)] hover:border-blue-500/60 hover:shadow-[0_16px_34px_-14px_rgba(37,99,235,0.22)]',
    gridImageFrame: 'border-b border-slate-100 bg-gradient-to-b from-white to-slate-100/80',
    listImageFrame: 'border-l border-slate-100 bg-gradient-to-b from-white to-slate-100/80',
    productTitle: 'text-[#0a1020] group-hover:text-blue-700',
    productDesc: 'text-slate-600',
    cardFooter: 'bg-[#0a1020] text-white',
    priceLabel: 'text-slate-400',
    fixedPrice: 'text-sky-300',
    customPrice: 'text-blue-100',
    detailCue:
      'border-white/15 bg-white/10 text-slate-200 group-hover:border-sky-400/50 group-hover:text-sky-300',
    stockStyles: LIGHT_STOCK_STYLES,
    resultHint: 'text-slate-600',
  },
};

function ProductQuickViewModal({
  product,
  business,
  variant,
  onClose,
}: {
  product: PublicProductViewModel;
  business: PublicBusinessViewModel;
  variant: CatalogThemeVariant;
  onClose: () => void;
}) {
  const isDark = variant === 'obsidian';
  const stockStyle = (isDark ? DARK_STOCK_STYLES : LIGHT_STOCK_STYLES)[product.stockStatus];

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const modalMarkup = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#03060f]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-product-title"
      onClick={onClose}
    >
      <div
        className={`relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:flex-row sm:rounded-3xl ${
          isDark
            ? 'border-slate-700/80 bg-[#0b1222] text-slate-100 shadow-[0_28px_80px_-20px_rgba(37,99,235,0.45)]'
            : 'border-slate-200 bg-white text-slate-900 shadow-[0_28px_80px_-24px_rgba(10,16,32,0.45)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
            isDark
              ? 'bg-gradient-to-l from-transparent via-sky-400 to-transparent'
              : 'bg-gradient-to-l from-transparent via-blue-600 to-transparent'
          }`}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="بستن جزئیات محصول"
          className={`absolute left-3.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition ${
            isDark
              ? 'border-slate-700 bg-[#0a1020]/85 text-slate-200 hover:border-blue-500 hover:text-white'
              : 'border-slate-200 bg-white/90 text-slate-700 hover:border-blue-400 hover:text-blue-700'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        <div className="flex aspect-square max-h-72 w-full shrink-0 items-center justify-center bg-gradient-to-b from-white to-slate-100 p-6 sm:max-h-none sm:w-[46%]">
          <img
            src={product.image.url}
            alt={product.name}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="flex flex-1 flex-col justify-between gap-5 overflow-y-auto p-5 sm:p-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 pl-10">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${stockStyle.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${stockStyle.dot}`} />
                {STOCK_STATUS_LABELS[product.stockStatus]}
              </span>
              <span
                className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
              >
                {business.name}
              </span>
            </div>

            <h2
              id="quick-view-product-title"
              className={`text-xl font-extrabold leading-snug sm:text-2xl ${
                isDark ? 'text-white' : 'text-[#090d16]'
              }`}
            >
              {product.name}
            </h2>

            {product.description ? (
              <p
                className={`whitespace-pre-line text-sm leading-7 ${
                  isDark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {product.description}
              </p>
            ) : (
              <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                توضیحات تکمیلی برای این محصول ثبت نشده است.
              </p>
            )}
          </div>

          <div className="space-y-3.5">
            <div
              className={`rounded-2xl border p-4 ${
                isDark
                  ? 'border-blue-500/30 bg-[#070d1b]'
                  : variant === 'cyber'
                    ? 'border-[#0a1020] bg-[#0a1020] text-white'
                    : 'border-blue-100 bg-blue-50/70'
              }`}
            >
              <span
                className={`block text-[11px] font-medium ${
                  isDark || variant === 'cyber' ? 'text-slate-400' : 'text-blue-700/80'
                }`}
              >
                قیمت
              </span>
              <p
                className={`mt-1 ${
                  product.price.type === 'FIXED'
                    ? `text-xl font-extrabold sm:text-2xl ${
                        isDark || variant === 'cyber' ? 'text-sky-300' : 'text-blue-700'
                      }`
                    : `text-base font-bold ${
                        isDark || variant === 'cyber' ? 'text-blue-100' : 'text-slate-900'
                      }`
                }`}
              >
                {formatPublicPriceText(product.price)}
              </p>
            </div>

            {business.phone || business.website ? (
              <div className="flex flex-wrap gap-2.5">
                {business.phone ? (
                  <a
                    href={toTelHref(business.phone)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)] transition hover:bg-blue-500"
                  >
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
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    <span>تماس تلفنی</span>
                  </a>
                ) : null}

                {business.website ? (
                  <a
                    href={business.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-800/80 text-slate-100 hover:border-blue-500/60 hover:bg-slate-800'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-700'
                    }`}
                  >
                    <span>وب‌سایت مجموعه</span>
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
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalMarkup, document.body) : null;
}

export function CatalogInteractiveShell({
  business,
  products,
  initialLayout,
  variant,
}: {
  business: PublicBusinessViewModel;
  products: PublicProductViewModel[];
  initialLayout: ProductDisplayLayout;
  variant: CatalogThemeVariant;
}) {
  const styles = VARIANT_CLASSES[variant];
  const [statusFilter, setStatusFilter] = useState<StockFilter>('ALL');
  const [query, setQuery] = useState('');
  const [activeLayout, setActiveLayout] = useState<ProductDisplayLayout>(initialLayout);
  const [selectedProduct, setSelectedProduct] = useState<PublicProductViewModel | null>(null);

  useEffect(() => {
    setActiveLayout(initialLayout);
  }, [initialLayout]);

  const statusCounts = useMemo(() => {
    const counts = { AVAILABLE: 0, COMING_SOON: 0, OUT_OF_STOCK: 0 };
    for (const product of products) {
      counts[product.stockStatus] += 1;
    }
    return counts;
  }, [products]);

  const filterPills = useMemo(() => {
    const pills: Array<{ id: StockFilter; label: string; count: number }> = [
      { id: 'ALL', label: 'همه', count: products.length },
    ];
    if (statusCounts.AVAILABLE > 0) {
      pills.push({
        id: 'AVAILABLE',
        label: STOCK_STATUS_LABELS.AVAILABLE,
        count: statusCounts.AVAILABLE,
      });
    }
    if (statusCounts.COMING_SOON > 0) {
      pills.push({
        id: 'COMING_SOON',
        label: STOCK_STATUS_LABELS.COMING_SOON,
        count: statusCounts.COMING_SOON,
      });
    }
    if (statusCounts.OUT_OF_STOCK > 0) {
      pills.push({
        id: 'OUT_OF_STOCK',
        label: STOCK_STATUS_LABELS.OUT_OF_STOCK,
        count: statusCounts.OUT_OF_STOCK,
      });
    }
    return pills;
  }, [products.length, statusCounts]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('fa-IR');
    return products.filter((product) => {
      if (statusFilter !== 'ALL' && product.stockStatus !== statusFilter) {
        return false;
      }
      if (normalizedQuery === '') {
        return true;
      }
      const inName = product.name.toLocaleLowerCase('fa-IR').includes(normalizedQuery);
      const inDesc = product.description
        ? product.description.toLocaleLowerCase('fa-IR').includes(normalizedQuery)
        : false;
      return inName || inDesc;
    });
  }, [products, query, statusFilter]);

  if (products.length === 0) {
    return (
      <div className={`rounded-3xl p-10 text-center sm:p-14 ${styles.emptyCard}`}>
        <div
          className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border ${
            styles.isDark
              ? 'border-blue-500/30 bg-blue-500/10 text-sky-300'
              : 'border-blue-100 bg-blue-50 text-blue-600'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-7 w-7"
            aria-hidden="true"
          >
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
          </svg>
        </div>
        <p className={`text-base font-bold sm:text-lg ${styles.emptyTitle}`}>
          هنوز محصول فعالی در این کاتالوگ ثبت نشده است.
        </p>
        <p className={`mt-2 text-xs sm:text-sm ${styles.emptySub}`}>
          به‌محض افزودن محصولات در پنل مدیریت، فهرست به‌صورت خودکار اینجا نمایش داده می‌شود.
        </p>
      </div>
    );
  }

  const hasActiveFilter = statusFilter !== 'ALL' || query.trim() !== '';

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className={`rounded-2xl p-3 sm:p-4 ${styles.controlBar}`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="فیلتر وضعیت موجودی"
          >
            {filterPills.map((pill) => {
              const active = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(pill.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    active ? styles.pillActive : styles.pillIdle
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                      active ? styles.pillCountActive : styles.pillCountIdle
                    }`}
                  >
                    {formatFaNumber(pill.count)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64 lg:w-72">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${styles.searchIcon}`}
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجوی نام یا توضیح محصول..."
                aria-label="جستجوی محصولات"
                className={`block w-full rounded-xl border py-2 pl-8 pr-9 text-xs transition focus:outline-hidden sm:text-sm ${styles.searchInput}`}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="پاک کردن جستجو"
                  className={`absolute left-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md transition ${styles.clearBtn}`}
                >
                  ×
                </button>
              ) : null}
            </div>

            <div
              className={`inline-flex shrink-0 items-center rounded-xl border p-1 ${styles.toggleTrack}`}
              role="group"
              aria-label="تغییر چیدمان نمایش محصولات"
            >
              <button
                type="button"
                onClick={() => setActiveLayout('grid')}
                aria-pressed={activeLayout === 'grid'}
                title="نمایش شبکه‌ای"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  activeLayout === 'grid' ? styles.toggleActive : styles.toggleIdle
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setActiveLayout('list')}
                aria-pressed={activeLayout === 'list'}
                title="نمایش لیستی"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  activeLayout === 'list' ? styles.toggleActive : styles.toggleIdle
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M8 6h13M8 12h13M8 18h13" />
                  <circle cx="4" cy="6" r="1" fill="currentColor" />
                  <circle cx="4" cy="12" r="1" fill="currentColor" />
                  <circle cx="4" cy="18" r="1" fill="currentColor" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {hasActiveFilter ? (
          <div className="mt-3 flex items-center justify-between border-t border-slate-500/15 pt-2.5 text-xs">
            <span className={styles.resultHint}>
              نمایش {formatFaNumber(filteredProducts.length)} از {formatFaNumber(products.length)}{' '}
              محصول
            </span>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setQuery('');
              }}
              className={`font-semibold underline-offset-4 hover:underline ${
                styles.isDark ? 'text-sky-300' : 'text-blue-600'
              }`}
            >
              پاک‌کردن فیلترها
            </button>
          </div>
        ) : null}
      </div>

      {filteredProducts.length === 0 ? (
        <div className={`rounded-3xl p-10 text-center ${styles.emptyCard}`}>
          <p className={`text-base font-bold ${styles.emptyTitle}`}>
            محصولی مطابق فیلتر یا جستجوی فعلی پیدا نشد.
          </p>
          <p className={`mt-1.5 text-xs sm:text-sm ${styles.emptySub}`}>
            عبارت دیگری جستجو کنید یا تمام محصولات کاتالوگ را نمایش دهید.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setQuery('');
            }}
            className={`mt-4 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${styles.emptyBtn}`}
          >
            نمایش همه محصولات
          </button>
        </div>
      ) : activeLayout === 'list' ? (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:gap-4">
          {filteredProducts.map((product) => {
            const stockStyle = styles.stockStyles[product.stockStatus];
            return (
              <article
                key={product.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedProduct(product)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedProduct(product);
                  }
                }}
                aria-label={`مشاهده جزئیات ${product.name}`}
                className={`group flex flex-row cursor-pointer overflow-hidden rounded-2xl transition duration-200 focus:outline-hidden ${styles.listCard}`}
              >
                <div
                  className={`relative h-28 w-28 shrink-0 p-2.5 sm:h-32 sm:w-32 sm:p-3 ${styles.listImageFrame}`}
                >
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div className="p-3.5 pb-2 sm:p-4 sm:pb-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2
                        className={`truncate text-sm font-bold transition sm:text-base ${styles.productTitle}`}
                      >
                        {product.name}
                      </h2>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${stockStyle.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${stockStyle.dot}`} />
                        {STOCK_STATUS_LABELS[product.stockStatus]}
                      </span>
                    </div>

                    {product.description ? (
                      <p
                        className={`mt-1.5 line-clamp-2 whitespace-pre-line text-xs leading-relaxed sm:text-sm ${styles.productDesc}`}
                      >
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 ${styles.cardFooter}`}
                  >
                    <p
                      className={
                        product.price.type === 'FIXED'
                          ? `text-sm font-extrabold sm:text-base ${styles.fixedPrice}`
                          : `truncate text-xs font-semibold sm:text-sm ${styles.customPrice}`
                      }
                    >
                      {formatPublicPriceText(product.price)}
                    </p>
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${styles.detailCue}`}
                      aria-hidden="true"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5"
                      >
                        <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                      </svg>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const stockStyle = styles.stockStyles[product.stockStatus];
            return (
              <article
                key={product.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedProduct(product)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedProduct(product);
                  }
                }}
                aria-label={`مشاهده جزئیات ${product.name}`}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl transition duration-200 focus:outline-hidden ${styles.gridCard}`}
              >
                <div
                  className={`relative aspect-square w-full overflow-hidden p-5 ${styles.gridImageFrame}`}
                >
                  <img
                    src={product.image.url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.04]"
                  />
                  <span
                    className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-xs backdrop-blur-md ${
                      styles.isDark
                        ? 'border-slate-700/60 bg-[#070b16]/85 text-white'
                        : stockStyle.badge
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${stockStyle.dot}`} />
                    {STOCK_STATUS_LABELS[product.stockStatus]}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between">
                  <div className="p-5 pb-4">
                    <h2
                      className={`text-base font-extrabold leading-snug transition sm:text-lg ${styles.productTitle}`}
                    >
                      {product.name}
                    </h2>

                    {product.description ? (
                      <p
                        className={`mt-2 line-clamp-2 whitespace-pre-line text-sm leading-relaxed ${styles.productDesc}`}
                      >
                        {product.description}
                      </p>
                    ) : null}
                  </div>

                  <div
                    className={`flex items-center justify-between gap-3 px-5 py-3.5 ${styles.cardFooter}`}
                  >
                    <div className="min-w-0">
                      <span className={`block text-[10px] font-medium ${styles.priceLabel}`}>
                        قیمت
                      </span>
                      <p
                        className={
                          product.price.type === 'FIXED'
                            ? `truncate text-base font-extrabold sm:text-lg ${styles.fixedPrice}`
                            : `truncate text-sm font-semibold ${styles.customPrice}`
                        }
                      >
                        {formatPublicPriceText(product.price)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${styles.detailCue}`}
                    >
                      <span>جزئیات</span>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      >
                        <path d="m15 18-6-6 6-6" />
                      </svg>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedProduct ? (
        <ProductQuickViewModal
          product={selectedProduct}
          business={business}
          variant={variant}
          onClose={() => setSelectedProduct(null)}
        />
      ) : null}
    </div>
  );
}
