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
        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
      >
        {errorMessage}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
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
          <h1 className="text-xl font-bold text-slate-900">داشبورد مدیریت</h1>
          <p className="mt-1 text-sm text-slate-600">
            نمای کلی کاتالوگ، وضعیت محصولات و دسترسی سریع به QR ثابت کسب‌وکار
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/products/new"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            + افزودن محصول جدید
          </Link>
          <Link
            href="/admin/settings"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            تنظیمات و قالب
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">کل محصولات</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{totalCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">محصولات فعال</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">ناموجود</p>
          <p className="mt-2 text-2xl font-bold text-rose-700">{outOfStockCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">قالب و چیدمان فعال</p>
          <p className="mt-2 text-base font-bold text-slate-900">{currentThemeName}</p>
          <p className="mt-1 text-xs text-slate-600">{currentLayoutName}</p>
        </div>
      </div>

      {business ? (
        <section className="grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-3">
          <div className="space-y-3 md:col-span-2">
            <h2 className="text-base font-bold text-slate-900">لینک و QR Code ثابت کاتالوگ</h2>
            <p className="text-sm leading-relaxed text-slate-600">
              این QR مستقیماً به آدرس ثابت کاتالوگ اشاره می‌کند. با ویرایش قیمت، افزودن محصول یا
              تغییر قالب نیازی به چاپ مجدد QR نیست.
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <p className="text-xs text-slate-500">آدرس عمومی کاتالوگ:</p>
              <a
                href={`/c/${business.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="mt-1 block break-all font-mono text-sm font-medium text-slate-900 hover:underline"
              >
                {business.catalogUrl}
              </a>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="/api/admin/qr-code?format=svg&download=1"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                دانلود QR (SVG)
              </a>
              <a
                href="/api/admin/qr-code?format=png&size=1024&download=1"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                دانلود QR باکیفیت چاپ (PNG)
              </a>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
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
