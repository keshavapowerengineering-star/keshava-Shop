// Brand images, shown on listings that have no photo of their own while that brand is the one shown.
// Only images the brand has authorised Keshava to use (dealer agreement). Files are in public/brands/.
// logo: a logo on white, shown whole (not cropped) with space around it.
export const BRAND_IMAGE: Record<string, { src: string; alt: string; logo?: boolean }> = {
  Polycab: { src: "/brands/polycab.jpg", alt: "Polycab wires and cables" },
  ABB: { src: "/brands/abb.jpg", alt: "ABB", logo: true },
  Siemens: { src: "/brands/siemens.jpg", alt: "Siemens", logo: true },
};
export const brandImage = (brand?: string) => (brand ? BRAND_IMAGE[brand] : undefined);
