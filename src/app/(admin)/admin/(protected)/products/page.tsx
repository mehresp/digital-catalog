import Link from 'next/link';
import { getServices } from '@/infrastructure/config/container';
import { requireAdminPageSession } from '@/modules/authentication/presentation/session-cookie';
import { ProductListClient } from '@/modules/products/presentation/ProductListClient';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const auth = await requireAdminPageSession();
  const resolvedSearchParams = await searchParams;
  const requestedPage = Math.max(1, Number(resolvedSearchParams.page ?? '1') || 1);

  const { productService } = getServices();
  const result = await productService.list(auth.user.businessId, {
    page: requestedPage,
    pageSize: 50,
  });

  const totalPages = Math.max(1, Math.ceil(result.meta.total / result.meta.pageSize));
  const currentPage = result.meta.page;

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

      {totalPages > 1 ? (
        <nav
          aria-label="صفحه‌بندی محصولات"
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
        >
          <span className="text-slate-600">
            صفحه {currentPage} از {totalPages} (مجموع {result.meta.total} محصول)
          </span>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={`/admin/products?page=${currentPage - 1}`}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
              >
                صفحه قبل
              </Link>
            ) : null}
            {currentPage < totalPages ? (
              <Link
                href={`/admin/products?page=${currentPage + 1}`}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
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
