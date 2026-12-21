'use client';
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  PRODUCT_DISPLAY_LAYOUTS,
  normalizeProductLayout,
  type ProductDisplayLayout,
} from '@/modules/catalog';
import { themeMetadataList } from '@/modules/themes/metadata';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

interface AdminDashboardDto {
  business: {
    name: string;
    slug: string;
    catalogUrl: string;
  } | null;
  stats: {
    total: number;
    active: number;
    outOfStock: number;
  };
  themeId: string;
  productLayout: ProductDisplayLayout;
}

const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR');

export default function AdminDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminDashboardDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const res = await adminFetch<AdminDashboardDto>('/api/admin/dashboard');
        if (!cancelled) {
          setData(res.data);
        }
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AdminApiClientError && error.status === 401) {
          router.replace('/admin/login');
          return;
        }
        setErrorMessage(
          error instanceof AdminApiClientError ? error.message : 'خطا در بارگذاری داشبورد مدیریت.',
        );
      }
    }

    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800"
      >
        {errorMessage}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
        در حال بارگذاری اطلاعات داشبورد...
      </div>
    );
  }

  const totalCount = data.stats.total;
  const activeCount = data.stats.active;
  const outOfStockCount = data.stats.outOfStock;
  const currentThemeId = data.themeId ?? 'corporate';
  const currentThemeName =
    themeMetadataList.find((t) => t.id === currentThemeId)?.name ?? currentThemeId;
  const currentLayoutId = normalizeProductLayout(data.productLayout);
  const currentLayoutName =
    PRODUCT_DISPLAY_LAYOUTS.find((l) => l.id === currentLayoutId)?.name ?? currentLayoutId;

  const business = data.business;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#090d16] sm:text-2xl">داشبورد مدیریت</h1>
          <p className="mt-1 text-sm text-slate-600">
            نمای کلی کاتالوگ، وضعیت محصولات و دسترسی سریع به QR ثابت کسب‌وکار
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)] transition hover:bg-blue-500"
          >
            <span>+ افزودن محصول جدید</span>
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700"
          >
            تنظیمات و قالب
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-blue-600" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">کل محصولات</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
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
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#090d16]">
            {NUMBER_FORMATTER.format(totalCount)}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-emerald-500" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">محصولات فعال</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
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
                <path d="m9 12 2 2 4-4" />
                <circle cx="12" cy="12" r="10" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-700">
            {NUMBER_FORMATTER.format(activeCount)}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-rose-500" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">ناموجود</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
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
                <circle cx="12" cy="12" r="10" />
                <path d="m15 9-6 6M9 9l6 6" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-rose-700">
            {NUMBER_FORMATTER.format(outOfStockCount)}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-blue-600 to-sky-400"
          />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">قالب و چیدمان فعال</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-base font-extrabold text-[#090d16]">{currentThemeName}</p>
          <p className="mt-1 text-xs text-slate-600">{currentLayoutName}</p>
        </div>
      </div>

      {business ? (
        <section className="relative grid grid-cols-1 gap-6 overflow-hidden rounded-2xl border border-slate-800 bg-[#0a1020] bg-tech-grid-dark p-6 text-white shadow-[0_18px_48px_-24px_rgba(10,16,32,0.85)] md:grid-cols-3 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-transparent via-sky-400 to-transparent"
          />
          <div className="space-y-4 md:col-span-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/15 px-3 py-0.5 text-[11px] font-semibold text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
              لینک و QR Code ثابت
            </div>
            <h2 className="text-lg font-extrabold text-white sm:text-xl">
              لینک و QR Code ثابت کاتالوگ
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              این QR مستقیماً به آدرس ثابت کاتالوگ اشاره می‌کند. با ویرایش قیمت، افزودن محصول یا
              تغییر قالب نیازی به چاپ مجدد QR نیست.
            </p>
            <div className="rounded-xl border border-slate-700/90 bg-[#060a14] px-4 py-3">
              <p className="text-xs text-slate-400">آدرس عمومی کاتالوگ:</p>
              <a
                href={`/c/${business.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="mt-1 block break-all font-mono text-sm font-semibold text-sky-300 hover:text-sky-200 hover:underline"
              >
                {business.catalogUrl}
              </a>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="/api/admin/qr-code?format=svg&download=1"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(37,99,235,0.8)] transition hover:bg-blue-500"
              >
                دانلود QR (SVG)
              </a>
              <a
                href="/api/admin/qr-code?format=png&size=1024&download=1"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-sky-400/60 hover:bg-white/10"
              >
                دانلود QR باکیفیت چاپ (PNG)
              </a>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-blue-500/30 bg-white p-4 shadow-[0_0_32px_-12px_rgba(56,189,248,0.5)]">
            <img
              src="/api/admin/qr-code?format=svg"
              alt={`QR Code کاتالوگ ${business.name}`}
              className="h-44 w-44"
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
