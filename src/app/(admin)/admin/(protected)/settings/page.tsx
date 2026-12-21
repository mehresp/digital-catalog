'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { BusinessSettingsDto } from '@/modules/business-settings';
import { SettingsFormClient } from '@/modules/business-settings/presentation/SettingsFormClient';
import { AdminApiClientError, adminFetch } from '@/shared/http/admin-client';

export default function AdminSettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<BusinessSettingsDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      try {
        const res = await adminFetch<BusinessSettingsDto>('/api/admin/settings');
        if (!cancelled) {
          setSettings(res.data);
        }
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AdminApiClientError && error.status === 401) {
          router.replace('/admin/login');
          return;
        }
        setErrorMessage(
          error instanceof AdminApiClientError
            ? error.message
            : 'بارگذاری تنظیمات کسب‌وکار ناموفق بود.',
        );
      }
    }

    void loadSettings();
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

  if (!settings) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
        در حال بارگذاری تنظیمات کسب‌وکار...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-[#090d16] sm:text-2xl">
          تنظیمات کسب‌وکار و قالب
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          اطلاعات تماس، لوگو، قالب نمایش کاتالوگ و دریافت QR Code ثابت
        </p>
      </div>

      <SettingsFormClient initialSettings={settings} />
    </div>
  );
}
