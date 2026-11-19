import type { Category, Product, ProductWithCategory } from "@/types";
import { mockCategories, mockProducts } from "./mock-data";

/*
  REPOSITORY KATALOG (mock).
  ---------------------------------------------------------------
  Semua fungsi async walaupun datanya lokal. Tujuannya: saat FASE 4
  memakai Supabase, tanda tangan fungsi di sini tidak berubah — hanya
  isinya yang diganti dengan query `.from("products").select(...)`.
  UI tidak pernah tahu (dan tidak perlu tahu) data dari mana.
*/

export type ProductSort = "featured" | "newest" | "price-asc" | "price-desc";

export type ProductQuery = {
  search?: string;
  categorySlug?: string;
  sort?: ProductSort;
};

const categoryById = new Map(mockCategories.map((c) => [c.id, c]));

function decorate(product: Product): ProductWithCategory {
  const category = categoryById.get(product.categoryId);
  if (!category) throw new Error(`Kategori tidak ditemukan: ${product.categoryId}`);
  return { ...product, category };
}

function matches(product: Product, query: ProductQuery) {
  if (!product.isActive) return false;

  if (query.categorySlug) {
    const category = categoryById.get(product.categoryId);
    if (category?.slug !== query.categorySlug) return false;
  }

  const search = query.search?.trim().toLowerCase();
  if (search) {
    const haystack = `${product.name} ${product.description}`.toLowerCase();
    if (!haystack.includes(search)) return false;
  }

  return true;
}

function sortProducts(products: Product[], sort: ProductSort = "featured") {
  const sorted = [...products];
  switch (sort) {
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "newest":
      return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "featured":
    default:
      return sorted.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          b.createdAt.localeCompare(a.createdAt),
      );
  }
}

export async function listCategories(): Promise<Category[]> {
  return [...mockCategories];
}

export async function listProducts(
  query: ProductQuery = {},
): Promise<ProductWithCategory[]> {
  const filtered = mockProducts.filter((product) => matches(product, query));
  return sortProducts(filtered, query.sort).map(decorate);
}

export async function getProductBySlug(
  slug: string,
): Promise<ProductWithCategory | null> {
  const product = mockProducts.find((p) => p.slug === slug && p.isActive);
  return product ? decorate(product) : null;
}

export async function getFeaturedProducts(limit = 4): Promise<ProductWithCategory[]> {
  const featured = await listProducts({ sort: "featured" });
  return featured.filter((p) => p.isFeatured).slice(0, limit);
}

export async function getRelatedProducts(
  product: ProductWithCategory,
  limit = 4,
): Promise<ProductWithCategory[]> {
  const all = await listProducts({ sort: "featured" });
  return all
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .concat(all.filter((p) => p.id !== product.id && p.categoryId !== product.categoryId))
    .slice(0, limit);
}
