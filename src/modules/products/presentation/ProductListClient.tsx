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
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-medium text-slate-700">هنوز محصولی ثبت نشده است.</p>
          <Link
            href="/admin/products/new"
            className="mt-4 inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            افزودن اولین محصول
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-200">
            {products.map((product, index) => (
              <li
                key={product.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className="h-18 w-18 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                    {product.image ? (
                      <img
                        src={product.image.url}
                        alt={product.name}
                        className="h-full w-full object-contain"
                      />
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{product.name}</h2>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          product.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {product.isActive ? 'فعال در کاتالوگ' : 'غیرفعال'}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {STOCK_LABELS[product.stockStatus]}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-700">{formatPrice(product)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveProduct(index, -1)}
                    disabled={index === 0 || reordering}
                    title="انتقال به بالا"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveProduct(index, 1)}
                    disabled={index === products.length - 1 || reordering}
                    title="انتقال به پایین"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(product)}
                    disabled={busyId === product.id}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {product.isActive ? 'غیرفعال‌کردن' : 'فعال‌کردن'}
                  </button>
                  <a
                    href={`/admin/products/${product.id}/edit`}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    ویرایش
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(product)}
                    disabled={busyId === product.id}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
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
