import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/shop";
import { siteUrl } from "@/lib/config";

export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const S = siteUrl();
  const { categories, products } = await getCatalog();
  return [{ url: `${S}/` }, ...categories.map((c) => ({ url: `${S}/${c.id}` })), ...products.map((p) => ({ url: `${S}/p/${p.id}` })), { url: `${S}/offers` }, { url: `${S}/terms` }];
}
