'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { AdminProductDto } from '@/modules/products';
import { ProductListClient } from '@/modules/products/presentation/ProductListClient';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

interface ProductsListState {
  items: AdminProductDto[];
  page: number;
  pageSize: number;
  total: number;
}

function AdminProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [data, setData] = useState<ProductsListState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      try {
        const res = await adminFetch<AdminProductDto[]>(
          `/api/admin/products?page=${requestedPage}&pageSize=50`,
        );
        if (cancelled) return;
        const meta = res.meta as { page?: number; pageSize?: number; total?: number } | undefined;
        setData({
          items: res.data ?? [],
          page: Number(meta?.page ?? requestedPage),
          pageSize: Number(meta?.pageSize ?? 50),
          total: Number(meta?.total ?? res.data?.length ?? 0),
        });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AdminApiClientError && error.status === 401) {
          router.replace('/admin/login');
          return;
        }
        setErrorMessage(
          error instanceof AdminApiClientError
            ? error.message
            : 'بارگذاری فهرست محصولات ناموفق بود.',
        );
      }
    }

    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, [requestedPage, router]);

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
        در حال بارگذاری محصولات...
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const currentPage = data.page;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#090d16] sm:text-2xl">مدیریت محصولات</h1>
          <p className="mt-1 text-sm text-slate-600">
            افزودن، ویرایش، تغییر وضعیت موجودی، فعال‌سازی و مرتب‌سازی محصولات کاتالوگ
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)] transition hover:bg-blue-500"
        >
          + محصول جدید
        </Link>
      </div>

      <ProductListClient key={`${currentPage}-${data.items.length}`} initialProducts={data.items} />

      {totalPages > 1 ? (
        <nav
          aria-label="صفحه‌بندی محصولات"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-sm shadow-xs"
        >
          <span className="text-slate-600">
            صفحه {currentPage} از {totalPages} (مجموع {data.total} محصول)
          </span>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={`/admin/products?page=${currentPage - 1}`}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700"
              >
                صفحه قبل
              </Link>
            ) : null}
            {currentPage < totalPages ? (
              <Link
                href={`/admin/products?page=${currentPage + 1}`}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700"
              >
                صفحه بعد
              </Link>
            ) : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
          در حال بارگذاری محصولات...
        </div>
      }
    >
      <AdminProductsContent />
    </Suspense>
  );
}
