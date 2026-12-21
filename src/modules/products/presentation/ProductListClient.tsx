'use client';
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/modules/authentication/presentation/AdminShell';
import type { AdminProductDto } from '@/modules/products';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

const STOCK_LABELS = {
  AVAILABLE: 'موجود',
  OUT_OF_STOCK: 'ناموجود',
  COMING_SOON: 'به‌زودی',
} as const;

const STOCK_BADGES = {
  AVAILABLE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  OUT_OF_STOCK: 'border-rose-200 bg-rose-50 text-rose-700',
  COMING_SOON: 'border-sky-200 bg-sky-50 text-sky-700',
} as const;

function formatPrice(product: AdminProductDto): string {
  if (product.priceType === 'FIXED' && product.priceAmount !== null) {
    return `${new Intl.NumberFormat('fa-IR').format(BigInt(product.priceAmount))} تومان`;
  }
  return product.priceText ?? '—';
}

export function ProductListClient({ initialProducts }: { initialProducts: AdminProductDto[] }) {
  const { csrfToken } = useAdminAuth();
  const router = useRouter();
  const [products, setProducts] = useState<AdminProductDto[]>(initialProducts);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  async function toggleActive(product: AdminProductDto) {
    setBusyId(product.id);
    setFeedback(null);
    try {
      const res = await adminFetch<AdminProductDto>(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        csrfToken,
        body: { isActive: !product.isActive },
      });
      setProducts((prev) => prev.map((item) => (item.id === product.id ? res.data : item)));
      setFeedback({
        type: 'success',
        text: res.data.isActive
          ? `محصول «${res.data.name}» فعال شد.`
          : `محصول «${res.data.name}» غیرفعال شد.`,
      });
      router.refresh();
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof AdminApiClientError ? error.message : 'به‌روزرسانی وضعیت ناموفق بود.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(product: AdminProductDto) {
    if (!window.confirm(`آیا از حذف محصول «${product.name}» مطمئن هستید؟`)) {
      return;
    }

    setBusyId(product.id);
    setFeedback(null);
    try {
      await adminFetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
        csrfToken,
      });
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      setFeedback({ type: 'success', text: `محصول «${product.name}» حذف شد.` });
      router.refresh();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof AdminApiClientError ? error.message : 'حذف محصول ناموفق بود.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function moveProduct(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= products.length) {
      return;
    }

    const previous = [...products];
    const reordered = [...products];
    const currentItem = reordered[index];
    const swapItem = reordered[targetIndex];
    if (!currentItem || !swapItem) return;

    reordered[index] = swapItem;
    reordered[targetIndex] = currentItem;

    const payloadItems = reordered.map((item, idx) => ({
      id: item.id,
      sortOrder: idx,
    }));

    const optimistic = reordered.map((item, idx) => ({ ...item, sortOrder: idx }));
    setProducts(optimistic);
    setReordering(true);
    setFeedback(null);

    try {
      await adminFetch('/api/admin/products/reorder', {
        method: 'PATCH',
        csrfToken,
        body: { items: payloadItems },
      });
      setFeedback({ type: 'success', text: 'ترتیب نمایش محصولات ذخیره شد.' });
      router.refresh();
    } catch (error) {
      setProducts(previous);
      setFeedback({
        type: 'error',
        text: error instanceof AdminApiClientError ? error.message : 'تغییر ترتیب ناموفق بود.',
      });
    } finally {
      setReordering(false);
    }
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-xs">
          <p className="text-base font-bold text-slate-800">هنوز محصولی ثبت نشده است.</p>
          <p className="mt-1.5 text-sm text-slate-500">
            اولین محصول خود را اضافه کنید تا در کاتالوگ عمومی نمایش داده شود.
          </p>
          <Link
            href="/admin/products/new"
            className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)] transition hover:bg-blue-500"
          >
            افزودن اولین محصول
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <ul className="divide-y divide-slate-100">
            {products.map((product, index) => (
              <li
                key={product.id}
                className="flex flex-col gap-4 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                  <span
                    className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-500 sm:flex"
                    title="ترتیب نمایش"
                  >
                    {index + 1}
                  </span>
                  <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 p-1.5">
                    {product.image ? (
                      <img
                        src={product.image.url}
                        alt={product.name}
                        className="h-full w-full object-contain"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-extrabold text-[#090d16] sm:text-base">
                        {product.name}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          product.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {product.isActive ? 'فعال در کاتالوگ' : 'غیرفعال'}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STOCK_BADGES[product.stockStatus]}`}
                      >
                        {STOCK_LABELS[product.stockStatus]}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-blue-700">{formatPrice(product)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveProduct(index, -1)}
                    disabled={index === 0 || reordering}
                    title="انتقال به بالا"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveProduct(index, 1)}
                    disabled={index === products.length - 1 || reordering}
                    title="انتقال به پایین"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(product)}
                    disabled={busyId === product.id}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
                  >
                    {product.isActive ? 'غیرفعال‌کردن' : 'فعال‌کردن'}
                  </button>
                  <a
                    href={`/admin/products/${product.id}/edit`}
                    className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-white"
                  >
                    ویرایش
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(product)}
                    disabled={busyId === product.id}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
                  >
                    حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
