import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServices } from '@/infrastructure/config/container';
import { getTheme } from '@/modules/themes';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { getPublicCatalog } = getServices();
  const catalog = await getPublicCatalog.execute(slug);

  if (!catalog) {
    return {
      title: 'کاتالوگ پیدا نشد',
    };
  }

  return {
    title: `${catalog.business.name} | کاتالوگ دیجیتال`,
    description: `مشاهده فهرست محصولات و قیمت‌های به‌روز ${catalog.business.name}`,
  };
}

export default async function PublicCatalogPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { getPublicCatalog } = getServices();
  const catalog = await getPublicCatalog.execute(slug);

  if (!catalog) {
    notFound();
  }

  const theme = getTheme(catalog.themeId);
  const ThemeComponent = theme.Component;

  return <ThemeComponent catalog={catalog} />;
}
