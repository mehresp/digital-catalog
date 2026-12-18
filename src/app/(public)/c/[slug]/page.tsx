import { PublicCatalogClient } from '@/modules/catalog/presentation/PublicCatalogClient';

export function generateStaticParams() {
  return [{ slug: '__slug__' }];
}

export default function PublicCatalogPage() {
  return <PublicCatalogClient />;
}
