// Product photos live in the public "product-images" storage bucket; products.image_path is the file's path there.
export const IMAGE_BUCKET = "product-images";
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const IMAGE_MAX = 2 * 1024 * 1024;

export function imageUrl(path: string | null | undefined): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return "";
  return `${base}/storage/v1/object/public/${IMAGE_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
