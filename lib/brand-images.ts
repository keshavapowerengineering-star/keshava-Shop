// Brand images, shown on listings that have no photo of their own while that brand is the one shown.
// Only images the brand has authorised Keshava to use (dealer agreement). Files are in public/brands/.
export const BRAND_IMAGE: Record<string, { src: string; alt: string }> = {
  Polycab: { src: "/brands/polycab.jpg", alt: "Polycab wires and cables" },
};
export const brandImage = (brand?: string) => (brand ? BRAND_IMAGE[brand] : undefined);
