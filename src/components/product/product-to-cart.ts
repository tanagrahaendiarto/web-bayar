/*
  Micro-interaction "product-to-cart" memakai Web Animations API
  (tanpa dependency). Thumbnail produk terbang menuju ikon keranjang,
  mengecil & memudar, lalu ikon keranjang ber-bounce singkat.

  - Durasi 400ms, easing cubic-bezier(0.2, 0.8, 0.2, 1).
  - Klon bersifat sementara: fixed, pointer-events none, dihapus setelah selesai,
    jadi tidak menghalangi navigasi/checkout.
  - `prefers-reduced-motion` → langsung skip; feedback lewat warna/status/toast.
*/

let cartElement: HTMLElement | null = null;

/** CartLink mendaftarkan elemen ikonnya di sini (satu sumber target). */
export function registerCartElement(element: HTMLElement | null) {
  cartElement = element;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/** Animasi fly. Kembalikan true bila animasi dijalankan, false bila dilewati. */
export function flyToCart(source: Element | null, imageUrl: string): boolean {
  const target = cartElement;
  if (!source || !target || !imageUrl || prefersReducedMotion()) return false;

  const start = source.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  if (start.width === 0 || start.height === 0) return false;

  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const targetVisible = end.width > 0 && end.height > 0
    && end.right > 0 && end.left < width && end.bottom > 0 && end.top < height;

  const size = Math.max(32, Math.min(start.width, 72));
  const startX = Math.max(size / 2, Math.min(width - size / 2, start.left + start.width / 2));
  const startY = Math.max(size / 2, Math.min(height - size / 2, start.top + start.height / 2));
  const dx = end.left + end.width / 2 - startX;
  const dy = end.top + end.height / 2 - startY;

  const clone = document.createElement("img");
  if (typeof clone.animate !== "function") return false;
  clone.src = source.querySelector("img")?.currentSrc || imageUrl;
  clone.alt = "";
  clone.setAttribute("aria-hidden", "true");
  Object.assign(clone.style, {
    position: "absolute",
    left: `${startX - size / 2}px`,
    top: `${startY - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    objectFit: "cover",
    borderRadius: "8px",
    boxShadow: "0 2px 6px rgb(23 34 31 / 0.18)",
  });
  const layer = document.createElement("div");
  layer.className = "pointer-events-none fixed inset-0 z-[60] overflow-hidden";
  layer.append(clone);
  document.body.append(layer);

  const animation = clone.animate(
    targetVisible ? [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(0.7)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.1)`, opacity: 0 },
    ] : [
      { transform: "scale(1)", opacity: 1 },
      { transform: "scale(0.65)", opacity: 0 },
    ],
    { duration: 400, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );

  animation.onfinish = () => {
    layer.remove();
    if (targetVisible && target.isConnected && !prefersReducedMotion()) bounceCart(target);
  };
  animation.oncancel = () => layer.remove();

  return true;
}

function bounceCart(target: HTMLElement) {
  target.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.15)", offset: 0.4 },
      { transform: "scale(1)" },
    ],
    { duration: 240, easing: "ease-out" },
  );
}
