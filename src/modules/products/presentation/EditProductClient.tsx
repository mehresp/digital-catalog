'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import NotFoundPage from '@/app/not-found';
import type { AdminProductDto } from '@/modules/products';
import { ProductFormClient } from '@/modules/products/presentation/ProductFormClient';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

type EditProductLoadState =
  | { status: 'loading' }
  | { status: 'ready'; product: AdminProductDto }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

export function EditProductClient() {
  const router = useRouter();
  const [state, setState] = useState<EditProductLoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    const match = window.location.pathname.match(/^\/admin\/products\/([^/]+)\/edit/);
    const rawId = match?.[1] ?? '';
    let id = '';
    try {
      id = decodeURIComponent(rawId).trim();
    } catch {
      id = '';
    }

    if (!id || id === '__id__') {
      setState({ status: 'not-found' });
      return;
    }

    async function loadProduct(productId: string) {
      try {
        const res = await adminFetch<AdminProductDto>(
          `/api/admin/products/${encodeURIComponent(productId)}`,
        );
        if (cancelled) return;
        setState({ status: 'ready', product: res.data });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AdminApiClientError) {
          if (error.status === 401) {
            router.replace('/admin/login');
            return;
          }
          if (error.status === 404) {
            setState({ status: 'not-found' });
            return;
          }
          setState({ status: 'error', message: error.message });
          return;
        }
        setState({ status: 'error', message: 'خطا در دریافت اطلاعات محصول.' });
      }
    }

    void loadProduct(id);
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (state.status === 'loading') {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
        در حال بارگذاری اطلاعات محصول...
      </div>
    );
  }

  if (state.status === 'not-found') {
    return <NotFoundPage />;
  }

  if (state.status === 'error') {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800"
      >
        {state.message}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-[#090d16] sm:text-2xl">ویرایش محصول</h1>
        <p className="mt-1 text-sm text-slate-600">{state.product.name}</p>
      </div>

      <ProductFormClient mode="edit" initialProduct={state.product} />
    </div>
  );
}
