'use client';
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useAdminAuth } from '@/modules/authentication/presentation/AdminShell';
import type { UploadedMediaDto } from '@/modules/media';
import type { AdminProductDto, PriceType, StockStatus } from '@/modules/products';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';
import { normalizeNumericInput } from '@/shared/validation/contact';

export function ProductFormClient({
  mode,
  initialProduct,
}: {
  mode: 'create' | 'edit';
  initialProduct?: AdminProductDto;
}) {
  const { csrfToken } = useAdminAuth();
  const router = useRouter();

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [priceType, setPriceType] = useState<PriceType>(initialProduct?.priceType ?? 'FIXED');
  const [priceAmount, setPriceAmount] = useState(initialProduct?.priceAmount ?? '');
  const [priceText, setPriceText] = useState(initialProduct?.priceText ?? '');
  const [stockStatus, setStockStatus] = useState<StockStatus>(
    initialProduct?.stockStatus ?? 'AVAILABLE',
  );
  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(initialProduct?.sortOrder ?? 0));
  const [imageId, setImageId] = useState(initialProduct?.imageId ?? '');
  const [imageUrl, setImageUrl] = useState(initialProduct?.image?.url ?? '');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await adminFetch<UploadedMediaDto>('/api/admin/media', {
        method: 'POST',
        csrfToken,
        formData,
      });
      setImageId(res.data.id);
      setImageUrl(res.data.url);
    } catch (error) {
      setErrorMessage(
        error instanceof AdminApiClientError ? error.message : 'آپلود تصویر ناموفق بود.',
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    if (!imageId) {
      setErrorMessage('لطفاً تصویر محصول را بارگذاری کنید.');
      return;
    }

    const parsedSortOrder = Number(normalizeNumericInput(sortOrder || '0'));
    if (!Number.isInteger(parsedSortOrder) || parsedSortOrder < 0) {
      setErrorMessage('ترتیب نمایش باید یک عدد صحیح غیرمنفی باشد.');
      return;
    }

    const normalizedAmount = normalizeNumericInput(priceAmount);

    const payload = {
      name: name.trim(),
      description: description.trim() ? description.trim() : null,
      priceType,
      priceAmount: priceType === 'FIXED' ? normalizedAmount : null,
      priceText: priceType === 'CUSTOM' ? priceText.trim() : null,
      imageId,
      stockStatus,
      isActive,
      sortOrder: parsedSortOrder,
    };

    setSubmitting(true);
    try {
      if (mode === 'create') {
        await adminFetch<AdminProductDto>('/api/admin/products', {
          method: 'POST',
          csrfToken,
          body: payload,
        });
      } else if (initialProduct) {
        await adminFetch<AdminProductDto>(`/api/admin/products/${initialProduct.id}`, {
          method: 'PATCH',
          csrfToken,
          body: payload,
        });
      }

      router.push('/admin/products');
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof AdminApiClientError ? error.message : 'ذخیره محصول ناموفق بود.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-6"
    >
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">تصویر محصول *</label>
          <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={name || 'پیش‌نمایش محصول'}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-slate-500">تصویری انتخاب نشده است</span>
            )}
          </div>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileUpload}
            disabled={uploading}
            className="block w-full text-xs text-slate-600 file:ml-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-slate-800"
          />
          <p className="text-xs text-slate-500">
            {uploading
              ? 'در حال پردازش و بهینه‌سازی تصویر...'
              : 'فرمت‌های مجاز: JPG، PNG، WebP (حداکثر ۵ مگابایت)'}
          </p>
        </div>

        <div className="space-y-4 md:col-span-2">
          <div>
            <label htmlFor="product-name" className="block text-sm font-medium text-slate-700">
              نام محصول *
            </label>
            <input
              id="product-name"
              type="text"
              required
              maxLength={200}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
            />
          </div>

          <div>
            <label
              htmlFor="product-description"
              className="block text-sm font-medium text-slate-700"
            >
              توضیحات (اختیاری)
            </label>
            <textarea
              id="product-description"
              rows={4}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
            />
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <span className="block text-sm font-medium text-slate-800">نوع قیمت *</span>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="priceType"
                  checked={priceType === 'FIXED'}
                  onChange={() => setPriceType('FIXED')}
                />
                <span>قیمت ثابت (تومان)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="priceType"
                  checked={priceType === 'CUSTOM'}
                  onChange={() => setPriceType('CUSTOM')}
                />
                <span>قیمت متنی دلخواه</span>
              </label>
            </div>

            {priceType === 'FIXED' ? (
              <div>
                <label htmlFor="price-amount" className="block text-xs font-medium text-slate-700">
                  مبلغ به تومان (عدد ۰ برای کالای رایگان مجاز است)
                </label>
                <input
                  id="price-amount"
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  required
                  placeholder="1250000"
                  value={priceAmount}
                  onChange={(e) => setPriceAmount(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="price-text" className="block text-xs font-medium text-slate-700">
                  متن قیمت
                </label>
                <input
                  id="price-text"
                  type="text"
                  required
                  maxLength={200}
                  placeholder="برای استعلام قیمت تماس بگیرید"
                  value={priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="stock-status" className="block text-sm font-medium text-slate-700">
                وضعیت موجودی
              </label>
              <select
                id="stock-status"
                value={stockStatus}
                onChange={(e) => setStockStatus(e.target.value as StockStatus)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
              >
                <option value="AVAILABLE">موجود</option>
                <option value="OUT_OF_STOCK">ناموجود</option>
                <option value="COMING_SOON">به‌زودی</option>
              </select>
            </div>

            <div>
              <label htmlFor="sort-order" className="block text-sm font-medium text-slate-700">
                ترتیب نمایش
              </label>
              <input
                id="sort-order"
                type="text"
                dir="ltr"
                inputMode="numeric"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4"
            />
            <span>نمایش در کاتالوگ عمومی (فعال)</span>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <Link
          href="/admin/products"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          انصراف
        </Link>
        <button
          type="submit"
          disabled={submitting || uploading}
          className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {submitting
            ? 'در حال ذخیره...'
            : mode === 'create'
              ? 'ثبت محصول'
              : 'ذخیره تغییرات'}
        </button>
      </div>
    </form>
  );
}
