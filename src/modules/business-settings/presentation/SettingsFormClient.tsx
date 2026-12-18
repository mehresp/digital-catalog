'use client';
/* eslint-disable @next/next/no-img-element */

import { useRouter } from 'next/navigation';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useAdminAuth } from '@/modules/authentication/presentation/AdminShell';
import type { BusinessSettingsDto } from '@/modules/business-settings';
import type { ProductDisplayLayout } from '@/modules/catalog';
import type { UploadedMediaDto } from '@/modules/media';
import { themeRegistry } from '@/modules/themes';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

export function SettingsFormClient({ initialSettings }: { initialSettings: BusinessSettingsDto }) {
  const { csrfToken } = useAdminAuth();
  const router = useRouter();

  const [name, setName] = useState(initialSettings.business.name);
  const [phone, setPhone] = useState(initialSettings.business.phone ?? '');
  const [address, setAddress] = useState(initialSettings.business.address ?? '');
  const [website, setWebsite] = useState(initialSettings.business.website ?? '');
  const [logoMediaId, setLogoMediaId] = useState<string | null>(
    initialSettings.business.logo?.id ?? null,
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(initialSettings.business.logo?.url ?? null);
  const [themeId, setThemeId] = useState(initialSettings.themeId);
  const [productLayout, setProductLayout] = useState<ProductDisplayLayout>(
    initialSettings.productLayout,
  );
  const [catalogUrl, setCatalogUrl] = useState(initialSettings.business.catalogUrl);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  async function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await adminFetch<UploadedMediaDto>('/api/admin/media', {
        method: 'POST',
        csrfToken,
        formData,
      });
      setLogoMediaId(res.data.id);
      setLogoUrl(res.data.url);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof AdminApiClientError ? error.message : 'آپلود لوگو ناموفق بود.',
      });
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(catalogUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await adminFetch<BusinessSettingsDto>('/api/admin/settings', {
        method: 'PATCH',
        csrfToken,
        body: {
          name: name.trim(),
          phone: phone.trim() ? phone.trim() : null,
          address: address.trim() ? address.trim() : null,
          website: website.trim() ? website.trim() : null,
          logoMediaId,
          themeId,
          productLayout,
        },
      });
      setLogoMediaId(res.data.business.logo?.id ?? null);
      setLogoUrl(res.data.business.logo?.url ?? null);
      setCatalogUrl(res.data.business.catalogUrl);
      setThemeId(res.data.themeId);
      setProductLayout(res.data.productLayout);
      setFeedback({ type: 'success', text: 'تنظیمات کسب‌وکار، قالب و چیدمان کاتالوگ ذخیره شد.' });
      window.dispatchEvent(new Event('dc:admin-refresh'));
      router.refresh();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof AdminApiClientError ? error.message : 'ذخیره تنظیمات ناموفق بود.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">لوگوی کسب‌وکار</label>
            <div className="flex aspect-square w-44 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
              {logoUrl ? (
                <img src={logoUrl} alt={name} className="h-full w-full object-contain" />
              ) : (
                <span className="text-xs text-slate-500">بدون لوگو</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800">
                <span>{uploadingLogo ? 'در حال آپلود...' : 'بارگذاری لوگو'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo}
                  className="hidden"
                />
              </label>
              {logoMediaId ? (
                <button
                  type="button"
                  onClick={() => {
                    setLogoMediaId(null);
                    setLogoUrl(null);
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  حذف لوگو
                </button>
              ) : null}
            </div>
          </div>

          <div className="space-y-4 md:col-span-2">
            <div>
              <label htmlFor="biz-name" className="block text-sm font-medium text-slate-700">
                نام کسب‌وکار *
              </label>
              <input
                id="biz-name"
                type="text"
                required
                maxLength={160}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                شناسه آدرس ثابت (Slug — فقط‌خواندنی)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={initialSettings.business.slug}
                  className="block w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 font-mono text-sm text-slate-600"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? 'کپی شد' : 'کپی لینک کاتالوگ'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="biz-phone" className="block text-sm font-medium text-slate-700">
                  شماره تماس
                </label>
                <input
                  id="biz-phone"
                  type="text"
                  dir="ltr"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="biz-website" className="block text-sm font-medium text-slate-700">
                  وب‌سایت
                </label>
                <input
                  id="biz-website"
                  type="url"
                  dir="ltr"
                  placeholder="https://example.com"
                  maxLength={500}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label htmlFor="biz-address" className="block text-sm font-medium text-slate-700">
                نشانی
              </label>
              <textarea
                id="biz-address"
                rows={2}
                maxLength={1000}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-5">
          <h2 className="text-base font-bold text-slate-900">انتخاب قالب کاتالوگ (Theme)</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {initialSettings.availableThemes.map((themeMeta) => {
              const registered = themeRegistry.find((t) => t.id === themeMeta.id);
              const PreviewComponent = registered?.Preview;
              const selected = themeId === themeMeta.id;

              return (
                <button
                  key={themeMeta.id}
                  type="button"
                  onClick={() => setThemeId(themeMeta.id)}
                  className={`flex flex-col gap-3 rounded-xl border p-3.5 text-right transition ${
                    selected
                      ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {PreviewComponent ? <PreviewComponent /> : null}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{themeMeta.name}</span>
                      {selected ? (
                        <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white">
                          انتخاب‌شده
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {themeMeta.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-5">
          <h2 className="text-base font-bold text-slate-900">
            چیدمان کارت محصولات (Product Display Layout)
          </h2>
          <p className="text-xs text-slate-600">
            نحوه نمایش کارت محصولات در کاتالوگ عمومی را بدون تغییر در اطلاعات محصولات انتخاب کنید.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {initialSettings.availableProductLayouts.map((layoutMeta) => {
              const selected = productLayout === layoutMeta.id;
              return (
                <button
                  key={layoutMeta.id}
                  type="button"
                  onClick={() => setProductLayout(layoutMeta.id)}
                  className={`flex flex-col gap-3 rounded-xl border p-4 text-right transition ${
                    selected
                      ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {layoutMeta.id === 'grid' ? (
                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-100 p-2.5">
                      <div className="rounded border border-slate-200 bg-white p-2">
                        <div className="mb-1.5 h-8 rounded bg-slate-200" />
                        <div className="h-2 w-3/4 rounded bg-slate-700" />
                        <div className="mt-1 h-2 w-1/2 rounded bg-slate-400" />
                      </div>
                      <div className="rounded border border-slate-200 bg-white p-2">
                        <div className="mb-1.5 h-8 rounded bg-slate-200" />
                        <div className="h-2 w-3/4 rounded bg-slate-700" />
                        <div className="mt-1 h-2 w-1/2 rounded bg-slate-400" />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-100 p-2.5">
                      <div className="flex items-center gap-2.5 rounded border border-slate-200 bg-white p-2">
                        <div className="h-10 w-10 shrink-0 rounded bg-slate-200" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2 w-2/3 rounded bg-slate-700" />
                          <div className="h-1.5 w-full rounded bg-slate-300" />
                          <div className="h-2 w-1/3 rounded bg-slate-500" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 rounded border border-slate-200 bg-white p-2">
                        <div className="h-10 w-10 shrink-0 rounded bg-slate-200" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2 w-2/3 rounded bg-slate-700" />
                          <div className="h-1.5 w-full rounded bg-slate-300" />
                          <div className="h-2 w-1/3 rounded bg-slate-500" />
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{layoutMeta.name}</span>
                      {selected ? (
                        <span className="shrink-0 rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white">
                          انتخاب‌شده
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500" dir="ltr">
                      {layoutMeta.englishLabel}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {layoutMeta.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 pt-4">
          <button
            type="submit"
            disabled={saving || uploadingLogo}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
          </button>
        </div>
      </form>

      <section className="flex flex-col items-start justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">QR Code اختصاصی کاتالوگ</h2>
          <p className="text-sm text-slate-600">
            نشانی مقصد:{' '}
            <span dir="ltr" className="font-mono text-xs text-slate-800">
              {catalogUrl}
            </span>
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <a
              href="/api/admin/qr-code?format=svg&download=1"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 sm:text-sm"
            >
              دریافت SVG
            </a>
            <a
              href="/api/admin/qr-code?format=png&size=1024&download=1"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              دریافت PNG چاپ (1024px)
            </a>
          </div>
        </div>

        <img
          src="/api/admin/qr-code?format=svg"
          alt="QR Code کاتالوگ"
          className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-2"
        />
      </section>
    </div>
  );
}
