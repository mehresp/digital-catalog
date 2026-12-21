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
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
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
        className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7"
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-slate-800">لوگوی کسب‌وکار</label>
            <div className="flex aspect-square w-44 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-gradient-to-b from-white to-slate-50 p-3">
              {logoUrl ? (
                <img src={logoUrl} alt={name} className="h-full w-full object-contain" />
              ) : (
                <span className="text-xs text-slate-500">بدون لوگو</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_-8px_rgba(37,99,235,0.75)] transition hover:bg-blue-500">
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
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                >
                  حذف لوگو
                </button>
              ) : null}
            </div>
          </div>

          <div className="space-y-4 md:col-span-2">
            <div>
              <label htmlFor="biz-name" className="block text-sm font-semibold text-slate-800">
                نام کسب‌وکار *
              </label>
              <input
                id="biz-name"
                type="text"
                required
                maxLength={160}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:outline-hidden focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                شناسه آدرس ثابت (Slug — فقط‌خواندنی)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={initialSettings.business.slug}
                  className="block w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 font-mono text-sm text-slate-600"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-white"
                >
                  {copied ? 'کپی شد' : 'کپی لینک کاتالوگ'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="biz-phone" className="block text-sm font-semibold text-slate-800">
                  شماره تماس
                </label>
                <input
                  id="biz-phone"
                  type="text"
                  dir="ltr"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:outline-hidden focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label htmlFor="biz-website" className="block text-sm font-semibold text-slate-800">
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
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:outline-hidden focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="biz-address" className="block text-sm font-semibold text-slate-800">
                نشانی
              </label>
              <textarea
                id="biz-address"
                rows={2}
                maxLength={1000}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:outline-hidden focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-6">
          <h2 className="text-base font-extrabold text-[#090d16]">انتخاب قالب کاتالوگ (Theme)</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {initialSettings.availableThemes.map((themeMeta) => {
              const registered = themeRegistry.find((t) => t.id === themeMeta.id);
              const PreviewComponent = registered?.Preview;
              const selected = themeId === themeMeta.id;
              const displayName = registered?.name ?? themeMeta.name;
              const displayDescription = registered?.description ?? themeMeta.description;

              return (
                <button
                  key={themeMeta.id}
                  type="button"
                  onClick={() => setThemeId(themeMeta.id)}
                  className={`flex flex-col gap-3 rounded-2xl border p-3.5 text-right transition ${
                    selected
                      ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  {PreviewComponent ? <PreviewComponent /> : null}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#090d16]">{displayName}</span>
                      {selected ? (
                        <span className="shrink-0 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                          انتخاب‌شده
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {displayDescription}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-6">
          <h2 className="text-base font-extrabold text-[#090d16]">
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
                  className={`flex flex-col gap-3 rounded-2xl border p-4 text-right transition ${
                    selected
                      ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  {layoutMeta.id === 'grid' ? (
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-2.5">
                      <div className="rounded-lg border border-slate-200 bg-white p-2">
                        <div className="mb-1.5 h-8 rounded bg-slate-200/80" />
                        <div className="h-2 w-3/4 rounded bg-slate-800" />
                        <div className="mt-1.5 h-2 w-1/2 rounded bg-blue-600" />
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-2">
                        <div className="mb-1.5 h-8 rounded bg-slate-200/80" />
                        <div className="h-2 w-3/4 rounded bg-slate-800" />
                        <div className="mt-1.5 h-2 w-1/2 rounded bg-blue-600" />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-100/80 p-2.5">
                      <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2">
                        <div className="h-10 w-10 shrink-0 rounded bg-slate-200/80" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2 w-2/3 rounded bg-slate-800" />
                          <div className="h-1.5 w-full rounded bg-slate-300" />
                          <div className="h-2 w-1/3 rounded bg-blue-600" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2">
                        <div className="h-10 w-10 shrink-0 rounded bg-slate-200/80" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2 w-2/3 rounded bg-slate-800" />
                          <div className="h-1.5 w-full rounded bg-slate-300" />
                          <div className="h-2 w-1/3 rounded bg-blue-600" />
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#090d16]">{layoutMeta.name}</span>
                      {selected ? (
                        <span className="shrink-0 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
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

        <div className="flex justify-end border-t border-slate-200 pt-5">
          <button
            type="submit"
            disabled={saving || uploadingLogo}
            className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.75)] transition hover:bg-blue-500 disabled:opacity-60"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
          </button>
        </div>
      </form>

      <section className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-2xl border border-slate-800 bg-[#0a1020] bg-tech-grid-dark p-6 text-white shadow-[0_18px_48px_-24px_rgba(10,16,32,0.85)] sm:flex-row sm:items-center sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-transparent via-sky-400 to-transparent"
        />
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
            QR Code اختصاصی
          </span>
          <h2 className="text-lg font-extrabold text-white">QR Code اختصاصی کاتالوگ</h2>
          <p className="text-sm text-slate-300">
            نشانی مقصد:{' '}
            <span dir="ltr" className="font-mono text-xs text-sky-300">
              {catalogUrl}
            </span>
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <a
              href="/api/admin/qr-code?format=svg&download=1"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_-6px_rgba(37,99,235,0.8)] transition hover:bg-blue-500 sm:text-sm"
            >
              دریافت SVG
            </a>
            <a
              href="/api/admin/qr-code?format=png&size=1024&download=1"
              className="rounded-xl border border-slate-600 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:border-sky-400/60 hover:bg-white/10 sm:text-sm"
            >
              دریافت PNG چاپ (1024px)
            </a>
          </div>
        </div>

        <img
          src="/api/admin/qr-code?format=svg"
          alt="QR Code کاتالوگ"
          className="h-36 w-36 rounded-2xl border border-blue-500/30 bg-white p-2 shadow-[0_0_28px_-10px_rgba(56,189,248,0.45)]"
        />
      </section>
    </div>
  );
}
