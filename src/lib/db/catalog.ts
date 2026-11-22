import type { Database } from "@/types/database";
import type { Category, Product, ProductWithCategory } from "@/types";
import { createClient } from "@/lib/supabase/server";

/*
  REPOSITORY KATALOG (Supabase).
  ---------------------------------------------------------------
  Tanda tangan fungsi & tipe hasil sengaja tidak berubah dari versi mock,
  jadi seluruh komponen UI tidak perlu tahu sumber datanya.

  RLS `products_public_read` hanya mengembalikan produk aktif untuk anon;
  filter `is_active` di sini adalah lapis kedua (dan membuat perilaku sama
  untuk admin yang memakai klien yang sama).
*/

export type ProductSort = "featured" | "newest" | "price-asc" | "price-desc";

export type ProductQuery = {
  search?: string;
  categorySlug?: string;
  sort?: ProductSort;
};

type ProductRow = Database["public"]["Tables"]["products"]["Row"];
type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
type ProductWithCategoryRow = ProductRow & { categories: CategoryRow };

const PRODUCT_COLUMNS =
  "id, slug, name, description, price, stock, image_url, category_id, is_active, is_featured, created_at, categories!inner(id, name, slug)";

function toCategory(row: Pick<CategoryRow, "id" | "name" | "slug">): Category {
  return { id: row.id, name: row.name, slug: row.slug };
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    price: row.price,
    stock: row.stock,
    imageUrl: row.image_url,
    categoryId: row.category_id,
    isActive: row.is_active,
    isFeatured: row.is_featured,
    createdAt: row.created_at,
  };
}

function toProductWithCategory(row: ProductWithCategoryRow): ProductWithCategory {
  return { ...toProduct(row), category: toCategory(row.categories) };
}

function fail(context: string, error: { message: string }) {
  throw new Error(`[catalog] ${context}: ${error.message}`);
}

/** Pola ILIKE aman untuk `.or()`: kutip nilai agar koma/kurung tidak jadi filter. */
function likePattern(value: string) {
  return `%${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}%`;
}

export async function listCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug")
    .order("sort_order", { ascending: true });

  if (error) fail("listCategories", error);
  return (data ?? []).map(toCategory);
}

export async function listProducts(
  query: ProductQuery = {},
): Promise<ProductWithCategory[]> {
  const supabase = await createClient();
  let request = supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("is_active", true);

  if (query.categorySlug) {
    request = request.eq("categories.slug", query.categorySlug);
  }

  const search = query.search?.trim();
  if (search) {
    const pattern = likePattern(search);
    request = request.or(
      `name.ilike."${pattern}",description.ilike."${pattern}"`,
    );
  }

  switch (query.sort) {
    case "price-asc":
      request = request.order("price", { ascending: true });
      break;
    case "price-desc":
      request = request.order("price", { ascending: false });
      break;
    case "newest":
      request = request.order("created_at", { ascending: false });
      break;
    case "featured":
    default:
      request = request
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false });
      break;
  }

  const { data, error } = await request;
  if (error) fail("listProducts", error);

  return (data ?? []).map((row) =>
    toProductWithCategory(row as ProductWithCategoryRow),
  );
}

export async function getProductBySlug(
  slug: string,
): Promise<ProductWithCategory | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) fail("getProductBySlug", error);
  return data ? toProductWithCategory(data as ProductWithCategoryRow) : null;
}

export async function getFeaturedProducts(limit = 4): Promise<ProductWithCategory[]> {
  const featured = await listProducts({ sort: "featured" });
  return featured.filter((p) => p.isFeatured).slice(0, limit);
}

export async function getRelatedProducts(
  product: ProductWithCategory,
  limit = 4,
): Promise<ProductWithCategory[]> {
  const supabase = await createClient();
  const base = () =>
    supabase
      .from("products")
      .select(PRODUCT_COLUMNS)
      .eq("is_active", true)
      .neq("id", product.id)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit);

  // Kategori sama didahulukan, sisa slot diisi produk lain — sama seperti
  // perilaku versi mock.
  const [sameCategory, others] = await Promise.all([
    base().eq("category_id", product.categoryId),
    base().neq("category_id", product.categoryId),
  ]);

  if (sameCategory.error) fail("getRelatedProducts (kategori)", sameCategory.error);
  if (others.error) fail("getRelatedProducts (lain)", others.error);

  return [...(sameCategory.data ?? []), ...(others.data ?? [])]
    .slice(0, limit)
    .map((row) => toProductWithCategory(row as ProductWithCategoryRow));
}
