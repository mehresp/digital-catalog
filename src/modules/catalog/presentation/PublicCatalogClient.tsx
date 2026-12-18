'use client';

import { useEffect, useState } from 'react';
import NotFoundPage from '@/app/not-found';
import type { PublicCatalogViewModel } from '@/modules/catalog';
import { getTheme } from '@/modules/themes';

type CatalogLoadState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: PublicCatalogViewModel }
  | { status: 'not-found' }
  | { status: 'error' };

export function PublicCatalogClient() {
  const [state, setState] = useState<CatalogLoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    const match = window.location.pathname.match(/^\/c\/([^/]+)/);
    const rawSlug = match?.[1] ?? '';
    let slug = '';
    try {
      slug = decodeURIComponent(rawSlug).trim();
    } catch {
      slug = '';
    }

    if (!slug || slug === '__slug__') {
      document.title = 'کاتالوگ پیدا نشد';
      setState({ status: 'not-found' });
      return;
    }

    async function loadCatalog(targetSlug: string) {
      try {
        const res = await fetch(`/api/public/catalog/${encodeURIComponent(targetSlug)}`, {
          cache: 'no-store',
        });

        if (cancelled) return;

        if (res.status === 404) {
          document.title = 'کاتالوگ پیدا نشد';
          setState({ status: 'not-found' });
          return;
        }

        if (!res.ok) {
          setState({ status: 'error' });
          return;
        }

        const payload = (await res.json()) as { data?: PublicCatalogViewModel };
        if (!payload?.data) {
          setState({ status: 'not-found' });
          return;
        }

        const catalog = payload.data;
        document.title = `${catalog.business.name} | کاتالوگ دیجیتال`;

        let metaDesc = document.querySelector('meta[name="description"]');
        if (!metaDesc) {
          metaDesc = document.createElement('meta');
          metaDesc.setAttribute('name', 'description');
          document.head.appendChild(metaDesc);
        }
        metaDesc.setAttribute(
          'content',
          `مشاهده فهرست محصولات و قیمت‌های به‌روز ${catalog.business.name}`,
        );

        setState({ status: 'ready', catalog });
      } catch {
        if (!cancelled) {
          setState({ status: 'error' });
        }
      }
    }

    void loadCatalog(slug);
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'loading') {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-slate-500">در حال بارگذاری کاتالوگ...</p>
      </main>
    );
  }

  if (state.status === 'not-found') {
    return <NotFoundPage />;
  }

  if (state.status === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">خطا در دریافت اطلاعات کاتالوگ</h1>
        <p className="mt-2 text-sm text-slate-600">
          ارتباط با سرور برقرار نشد. لطفاً صفحه را مجدداً بارگذاری کنید.
        </p>
      </main>
    );
  }

  const theme = getTheme(state.catalog.themeId);
  const ThemeComponent = theme.Component;
  return <ThemeComponent catalog={state.catalog} />;
}
