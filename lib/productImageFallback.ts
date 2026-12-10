// Existing Macro Maxxer artwork; never a fabricated restaurant/product photo.
export const PRODUCT_IMAGE_FALLBACK = "/logo.svg";

// Some legacy sources use the literal string "none". Sending it to next/image
// throws before onError can run; treat every invalid source as missing instead.
export function isUsableImageSource(src?: string): src is string {
  if (!src || src === PRODUCT_IMAGE_FALLBACK || /^(?:none|null|undefined)$/i.test(src)) return false;
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try { const url = new URL(src); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
}
