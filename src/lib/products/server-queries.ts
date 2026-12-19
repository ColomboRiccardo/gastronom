import { createClient } from "@/lib/supabase/server";

import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  buildPageMeta,
  PRICE_RANGES,
  PUBLIC_PRODUCTS_PAGE_SIZE,
  type AdminProductsSortKey,
  type PaginatedResult,
  type SortOption,
} from "./constants";
import {
  mapDbProductToAdminProduct,
  mapDbProductToUiProduct,
  mapTagTranslations,
} from "./mappers";
import { type CategoryTranslationRow } from "./resolve-copy";
import {
  type AdminProduct,
  type CategorySummary,
  type DbProductRow,
  type DbTagTranslationRow,
  type TagSummary,
  type UiProduct,
} from "./types";

const FEATURED_SAMPLE_SIZE = 120;

const PUBLISHED_PRODUCTS_SELECT = `
  id,
  name,
  slug,
  description,
  category_id,
  price,
  stock,
  status,
  image_url,
  badge,
  published,
  is_frozen,
  created_at,
  lackmann_data,
  editor_locked_fields,
  product_translations ( language, name, description ),
  categories (
    id,
    name,
    slug,
    source_key,
    category_translations ( language, name )
  ),
  product_tags (
    tags (
      id,
      slug,
      name,
      published,
      tag_translations ( language, name, intro, seo_title, seo_description )
    )
  )
`;

const FEATURED_PRODUCTS_SELECT = PUBLISHED_PRODUCTS_SELECT;

const TAG_SELECT = `
  id,
  slug,
  name,
  published,
  sort_order,
  image_url,
  updated_at,
  tag_translations ( language, name, intro, seo_title, seo_description ),
  product_tags ( product_id, products ( published ) )
`;

interface DbTagRow {
  id: number;
  slug: string;
  name: string;
  published: boolean;
  sort_order: number | null;
  image_url: string | null;
  updated_at?: string | null;
  tag_translations?: DbTagTranslationRow[] | null;
  product_tags?: Array<{
    product_id: number;
    products: { published: boolean } | { published: boolean }[] | null;
  }> | null;
}

function countPublishedProducts(row: DbTagRow): number {
  let n = 0;
  for (const link of row.product_tags ?? []) {
    const p = Array.isArray(link.products) ? link.products[0] : link.products;
    if (p?.published) n += 1;
  }
  return n;
}

function mapTagSummary(row: DbTagRow): TagSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    imageUrl: row.image_url ?? null,
    sortOrder: Number(row.sort_order ?? 0),
    count: countPublishedProducts(row),
    translations: mapTagTranslations(row.tag_translations),
    updatedAt: row.updated_at ?? null,
  };
}

/** Published tags with at least one published product, for listings and link lists. */
export async function fetchPublishedTags(): Promise<TagSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .select(TAG_SELECT)
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Failed to fetch tags:", error.message);
    return [];
  }

  return ((data || []) as unknown as DbTagRow[])
    .map(mapTagSummary)
    .filter((tag) => tag.count > 0);
}

export type TagLookup =
  | { kind: "found"; tag: TagSummary }
  | { kind: "redirect"; slug: string }
  | { kind: "missing" };

/** Resolve a /collections/<slug> request, following old slugs when renamed. */
export async function lookupPublishedTagBySlug(slug: string): Promise<TagLookup> {
  const trimmed = slug.trim();
  if (!trimmed) return { kind: "missing" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .select(TAG_SELECT)
    .eq("published", true)
    .eq("slug", trimmed)
    .limit(1);

  if (error) {
    console.error("Failed to fetch tag by slug:", error.message);
    return { kind: "missing" };
  }

  const row = (data as unknown as DbTagRow[] | null)?.[0];
  if (row) return { kind: "found", tag: mapTagSummary(row) };

  const { data: redirect } = await supabase
    .from("tag_slug_redirects")
    .select("tags ( slug, published )")
    .eq("old_slug", trimmed)
    .limit(1);

  const target = (redirect as unknown as Array<{
    tags: { slug: string; published: boolean } | { slug: string; published: boolean }[] | null;
  }> | null)?.[0]?.tags;
  const tag = Array.isArray(target) ? target[0] : target;
  if (tag?.published && tag.slug && tag.slug !== trimmed) {
    return { kind: "redirect", slug: tag.slug };
  }

  return { kind: "missing" };
}

/** Paginated published products carrying a given tag. */
export async function fetchPublishedProductsByTag(
  tagId: number,
  params: { page?: number; pageSize?: number } = {},
): Promise<PaginatedResult<UiProduct>> {
  const pageSize = params.pageSize ?? PUBLIC_PRODUCTS_PAGE_SIZE;
  const requestedPage = params.page ?? 1;
  const from = (Math.max(1, requestedPage) - 1) * pageSize;
  const to = from + pageSize - 1;

  const supabase = await createClient();
  const { data: links, error: linkError, count } = await supabase
    .from("product_tags")
    .select("product_id, products!inner ( id, published )", { count: "exact" })
    .eq("tag_id", tagId)
    .eq("products.published", true)
    .order("product_id", { ascending: false })
    .range(from, to);

  if (linkError) {
    console.error("Failed to fetch tagged product ids:", linkError.message);
    return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
  }

  const ids = ((links || []) as { product_id: number }[]).map((l) => l.product_id);
  if (ids.length === 0) {
    return { items: [], totalCount: count ?? 0, page: 1, pageSize, totalPages: 1 };
  }

  const { data, error } = await supabase
    .from("products")
    .select(PUBLISHED_PRODUCTS_SELECT)
    .in("id", ids)
    .eq("published", true);

  if (error) {
    console.error("Failed to fetch tagged products:", error.message);
    return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
  }

  const byId = new Map(
    ((data || []) as DbProductRow[]).map((row) => [row.id, mapDbProductToUiProduct(row)]),
  );
  const items = ids.map((id) => byId.get(id)).filter((p): p is UiProduct => Boolean(p));
  const totalCount = count ?? items.length;
  const meta = buildPageMeta(totalCount, requestedPage, pageSize);

  return { items, totalCount, page: meta.page, pageSize, totalPages: meta.totalPages };
}

/** Slugs of published tags for the sitemap. */
export async function fetchPublishedTagSlugs(): Promise<Array<{ slug: string; updatedAt: string | null }>> {
  const tags = await fetchPublishedTags();
  return tags.map((t) => ({ slug: t.slug, updatedAt: t.updatedAt }));
}

async function resolveCategoryIdsBySlug(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  slugs: string[],
): Promise<number[]> {
  if (slugs.length === 0) return [];

  const wanted = new Set(slugs);
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, source_key, name");

  if (error || !data) {
    console.error("Failed to resolve category slugs:", error?.message);
    return [];
  }

  return (data as { id: number; slug: string; source_key: string | null; name: string }[])
    .filter(
      (row) =>
        wanted.has(row.slug) ||
        (row.source_key != null && wanted.has(row.source_key)) ||
        wanted.has(row.name),
    )
    .map((row) => row.id);
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface PublishedProductsPageParams {
  page?: number;
  pageSize?: number;
  categories?: string[];
  priceRangeIndex?: number | null;
  sort?: SortOption;
}

function applyPublishedSort(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  sort: SortOption,
) {
  switch (sort) {
    case "price-asc":
      return query.order("price", { ascending: true });
    case "price-desc":
      return query.order("price", { ascending: false });
    case "name-asc":
      return query.order("name", { ascending: true });
    default:
      return query.order("created_at", { ascending: false });
  }
}

/** Paginated published products for the catalog page. */
export async function fetchPublishedProductsPage(
  params: PublishedProductsPageParams = {},
): Promise<PaginatedResult<UiProduct>> {
  const pageSize = params.pageSize ?? PUBLIC_PRODUCTS_PAGE_SIZE;
  const requestedPage = params.page ?? 1;
  const sort = params.sort ?? "newest";
  const categories = params.categories?.filter(Boolean) ?? [];

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(PUBLISHED_PRODUCTS_SELECT, { count: "exact" })
    .eq("published", true);

  if (categories.length > 0) {
    const ids = await resolveCategoryIdsBySlug(supabase, categories);
    if (ids.length === 0) {
      return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
    }
    if (ids.length === 1) {
      query = query.eq("category_id", ids[0]);
    } else {
      query = query.in("category_id", ids);
    }
  }

  if (params.priceRangeIndex != null && PRICE_RANGES[params.priceRangeIndex]) {
    const range = PRICE_RANGES[params.priceRangeIndex];
    query = query.gte("price", range.min);
    if (range.max !== Infinity) {
      query = query.lt("price", range.max);
    }
  }

  query = applyPublishedSort(query, sort);

  const from = (Math.max(1, requestedPage) - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await query.range(from, to);

  if (error) {
    console.error("Failed to fetch published products page:", error.message);
    return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
  }

  const totalCount = count ?? 0;
  const meta = buildPageMeta(totalCount, requestedPage, pageSize);

  return {
    items: ((data || []) as DbProductRow[]).map((row) => mapDbProductToUiProduct(row)),
    totalCount,
    page: meta.page,
    pageSize,
    totalPages: meta.totalPages,
  };
}

/** Single published product for /products/[slug]; null when missing or unpublished. */
export async function fetchPublishedProductBySlug(slug: string): Promise<UiProduct | null> {
  const trimmed = slug.trim();
  if (!trimmed) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PUBLISHED_PRODUCTS_SELECT)
    .eq("published", true)
    .eq("slug", trimmed)
    .limit(1);

  if (error) {
    console.error("Failed to fetch product by slug:", error.message);
    return null;
  }

  const row = (data as DbProductRow[] | null)?.[0];
  return row ? mapDbProductToUiProduct(row) : null;
}

/** Related picks from the same category, excluding the current product. */
export async function fetchRelatedPublishedProducts(
  categoryId: number | null,
  excludeId: number,
  count: number = 4,
): Promise<UiProduct[]> {
  if (categoryId == null) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(PUBLISHED_PRODUCTS_SELECT)
    .eq("published", true)
    .eq("category_id", categoryId)
    .neq("id", excludeId)
    .limit(24);

  if (error) {
    console.error("Failed to fetch related products:", error.message);
    return [];
  }

  const mapped = ((data || []) as DbProductRow[]).map((row) => mapDbProductToUiProduct(row));
  return shuffle(mapped).slice(0, count);
}

export interface PublishedProductSlug {
  slug: string;
  /** Last change (updated_at, falling back to created_at on older schemas). */
  updatedAt: string;
}

/** Slugs of every published product, for the sitemap. */
export async function fetchPublishedProductSlugs(): Promise<PublishedProductSlug[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("slug, created_at, updated_at")
    .eq("published", true)
    .not("slug", "is", null)
    .order("id", { ascending: true });

  if (error) {
    console.error("Failed to fetch product slugs:", error.message);
    return [];
  }

  return ((data || []) as { slug: string; created_at: string; updated_at?: string | null }[])
    .filter((row) => row.slug && row.slug.trim())
    .map((row) => ({ slug: row.slug, updatedAt: row.updated_at || row.created_at }));
}

/** Most recent product change per category, for sitemap lastModified. */
export async function fetchCategoryLastModified(): Promise<Map<number, string>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("category_id, updated_at, created_at")
    .eq("published", true)
    .not("category_id", "is", null);

  const out = new Map<number, string>();
  if (error) {
    console.error("Failed to fetch category modification dates:", error.message);
    return out;
  }

  for (const row of (data || []) as { category_id: number; updated_at?: string | null; created_at: string }[]) {
    const stamp = row.updated_at || row.created_at;
    const current = out.get(row.category_id);
    if (!current || stamp > current) out.set(row.category_id, stamp);
  }
  return out;
}

/** @deprecated Use fetchPublishedProductsPage for the catalog. */
export async function fetchPublishedProducts(): Promise<UiProduct[]> {
  const result = await fetchPublishedProductsPage({ page: 1, pageSize: 1000 });
  return result.items;
}

/** Server-side category aggregation with localized names attached. */
export async function fetchPublishedCategorySummaries(): Promise<CategorySummary[]> {
  const supabase = await createClient();

  const select = (withIntro: boolean) => `
      category_id,
      categories (
        id,
        name,
        slug,
        image_url,
        category_translations ( language, name${withIntro ? ", intro" : ""} )
      )
    `;

  interface CategoryNestRow {
    category_id: number | null;
    categories:
      | {
          id: number;
          name: string;
          slug: string;
          image_url: string | null;
          category_translations: CategoryTranslationRow[] | null;
        }
      | {
          id: number;
          name: string;
          slug: string;
          image_url: string | null;
          category_translations: CategoryTranslationRow[] | null;
        }[]
      | null;
  }

  const run = (withIntro: boolean) =>
    supabase
      .from("products")
      .select(select(withIntro))
      .eq("published", true)
      .not("category_id", "is", null);

  let { data, error } = await run(true);

  // Migration 018 adds category_translations.intro; until it runs, fall back
  // to the old shape instead of taking every category page down with it.
  if (error && /intro/.test(error.message)) {
    console.warn("category_translations.intro missing, run migration 018");
    ({ data, error } = await run(false));
  }

  if (error) {
    console.error("Failed to fetch category summaries:", error.message);
    return [];
  }

  const counts = new Map<
    number,
    {
      id: number;
      slug: string;
      name: string;
      count: number;
      imageUrl: string | null;
      translations: CategoryTranslationRow[];
    }
  >();

  for (const row of (data || []) as unknown as CategoryNestRow[]) {
    const nest = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    if (!nest?.id) continue;
    const existing = counts.get(nest.id);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(nest.id, {
        id: nest.id,
        slug: nest.slug,
        name: nest.name,
        count: 1,
        imageUrl: nest.image_url ?? null,
        translations: nest.category_translations ?? [],
      });
    }
  }

  return Array.from(counts.values())
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      count: row.count,
      imageUrl: row.imageUrl,
      translations: row.translations as CategorySummary["translations"],
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Pick random published products for the homepage featured grid. */
export async function fetchFeaturedPublishedProducts(
  count: number = 8,
): Promise<UiProduct[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(FEATURED_PRODUCTS_SELECT)
    .eq("published", true)
    .limit(FEATURED_SAMPLE_SIZE);

  if (error) {
    console.error("Failed to fetch featured products:", error.message);
    return [];
  }

  const mapped = ((data || []) as DbProductRow[]).map((row) => mapDbProductToUiProduct(row));
  return shuffle(mapped).slice(0, count);
}

export interface AdminProductsPageParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  published?: "all" | "published" | "draft";
  status?: "all" | "in-stock" | "low-stock" | "out-of-stock";
  sort?: AdminProductsSortKey;
}

const STATUS_FILTER_MAP: Record<string, string> = {
  "in-stock": "In Stock",
  "low-stock": "Low Stock",
  "out-of-stock": "Out of Stock",
};

function applyAdminSort(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  sort: AdminProductsSortKey,
) {
  const [key, dir] = sort.split("-") as [string, string];
  const ascending = dir === "asc";

  switch (key) {
    case "price":
      return query.order("price", { ascending });
    case "stock":
      return query.order("stock", { ascending });
    case "category":
      return query.order("category_id", { ascending, nullsFirst: false });
    default:
      return query.order("name", { ascending });
  }
}

/** Paginated products for admin management. */
export async function fetchAdminProductsPage(
  params: AdminProductsPageParams = {},
): Promise<PaginatedResult<AdminProduct>> {
  const pageSize = params.pageSize ?? ADMIN_PRODUCTS_PAGE_SIZE;
  const requestedPage = params.page ?? 1;
  const sort = params.sort ?? "name-asc";

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(PUBLISHED_PRODUCTS_SELECT, { count: "exact" });

  if (params.search?.trim()) {
    query = query.ilike("name", `%${params.search.trim()}%`);
  }

  if (params.category && params.category !== "all") {
    const ids = await resolveCategoryIdsBySlug(supabase, [params.category]);
    if (ids.length === 0) {
      return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
    }
    query = query.eq("category_id", ids[0]);
  }

  if (params.published === "published") {
    query = query.eq("published", true);
  } else if (params.published === "draft") {
    query = query.eq("published", false);
  }

  if (params.status && params.status !== "all") {
    const statusValue = STATUS_FILTER_MAP[params.status];
    if (statusValue) {
      query = query.eq("status", statusValue);
    }
  }

  query = applyAdminSort(query, sort);

  const from = (Math.max(1, requestedPage) - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await query.range(from, to);

  if (error) {
    console.error("Failed to fetch admin products page:", error.message);
    return { items: [], totalCount: 0, page: 1, pageSize, totalPages: 1 };
  }

  const totalCount = count ?? 0;
  const meta = buildPageMeta(totalCount, requestedPage, pageSize);

  return {
    items: ((data || []) as DbProductRow[]).map((row) => mapDbProductToAdminProduct(row)),
    totalCount,
    page: meta.page,
    pageSize,
    totalPages: meta.totalPages,
  };
}

/** Category options for admin filters (slug + localized-ready payload). */
export async function fetchAdminProductCategories(): Promise<CategorySummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(`
      id,
      name,
      slug,
      image_url,
      category_translations ( language, name ),
      products ( id )
    `)
    .order("name", { ascending: true });

  if (error) {
    console.error("Failed to fetch admin categories:", error.message);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.id as number,
    name: row.name as string,
    slug: row.slug as string,
    count: Array.isArray(row.products) ? row.products.length : 0,
    imageUrl: (row.image_url as string | null) ?? null,
    translations: (row.category_translations ?? []) as CategorySummary["translations"],
  }));
}

/** @deprecated Use fetchAdminProductsPage. */
export async function fetchAllProductsForAdmin(): Promise<AdminProduct[]> {
  const result = await fetchAdminProductsPage({ page: 1, pageSize: 1000 });
  return result.items;
}
