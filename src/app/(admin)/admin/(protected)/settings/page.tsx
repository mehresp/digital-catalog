import { getServices } from '@/infrastructure/config/container';
import { requireAdminPageSession } from '@/modules/authentication/presentation/session-cookie';
import { SettingsFormClient } from '@/modules/business-settings/presentation/SettingsFormClient';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const auth = await requireAdminPageSession();
  const { businessSettingsService } = getServices();
  const settings = await businessSettingsService.getSettings(auth.user.businessId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">تنظیمات کسب‌وکار و قالب</h1>
        <p className="mt-1 text-sm text-slate-600">
          اطلاعات تماس، لوگو، قالب نمایش کاتالوگ و دریافت QR Code ثابت
        </p>
      </div>

      <SettingsFormClient initialSettings={settings} />
    </div>
  );
}
