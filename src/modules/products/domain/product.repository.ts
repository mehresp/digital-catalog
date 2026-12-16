import type {
  CreateProductInput,
  ListProductsOptions,
  PaginatedProducts,
  ProductRecord,
  ProductStats,
  ReorderProductItem,
  UpdateProductInput,
} from './product';

export interface ProductRepository {
  findByIdForBusiness(id: string, businessId: string): Promise<ProductRecord | null>;
  listForBusiness(businessId: string, options?: ListProductsOptions): Promise<PaginatedProducts>;
  getStats(businessId: string): Promise<ProductStats>;
  listActiveForCatalog(businessId: string): Promise<ProductRecord[]>;
  create(input: CreateProductInput): Promise<ProductRecord>;
  update(id: string, businessId: string, input: UpdateProductInput): Promise<ProductRecord>;
  delete(id: string, businessId: string): Promise<{ deleted: boolean; imageId: string | null }>;
  reorderInTransaction(businessId: string, items: ReorderProductItem[]): Promise<void>;
}
