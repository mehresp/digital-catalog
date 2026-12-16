import Link from 'next/link';
import { getServices } from '@/infrastructure/config/container';
import { requireAdminPageSession } from '@/modules/authentication/presentation/session-cookie';
import { ProductListClient } from '@/modules/products/presentation/ProductListClient';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  const auth = await requireAdminPageSession();
  const { productService } = getServices();
  const result = await productService.list(auth.user.businessId, { page: 1, pageSize: 100 });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">مدیریت محصولات</h1>
          <p className="mt-1 text-sm text-slate-600">
            افزودن، ویرایش، تغییر وضعیت موجودی، فعال‌سازی و مرتب‌سازی محصولات کاتالوگ
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          + محصول جدید
        </Link>
      </div>

      <ProductListClient initialProducts={result.items} />
    </div>
  );
}
