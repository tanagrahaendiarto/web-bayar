"use client";

import { Check } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useStorePrefs } from "@/components/layout/store-preferences";
import { translate } from "@/lib/store-copy";
import type { CartItem, Product } from "@/types";

const STORAGE_KEY = "karsa-cart-v1";
const LEGACY_STORAGE_KEY = "bakti-cart-v1";
const MAX_QUANTITY = 99;

type CartInput = Pick<Product, "id" | "slug" | "name" | "price" | "imageUrl" | "stock">;

type Snapshot = { items: CartItem[]; hydrated: boolean };

/*
  localStorage adalah "external store" bagi React. Primitive resminya
  useSyncExternalStore: tidak ada setState di effect, aman saat hydration
  (server merender keranjang kosong), dan sinkron antar-tab gratis.
  Item hanya menyimpan snapshot ringkas; harga final tetap dari server.
*/

const SERVER_SNAPSHOT: Snapshot = { items: [], hydrated: false };
let clientSnapshot: Snapshot = SERVER_SNAPSHOT;
let loaded = false;
let storageWriteFailed = false;
const listeners = new Set<() => void>();

function readStorage(fallback: CartItem[] = []): CartItem[] {
  try {
    // Migrasi satu kali dari key lama (nama brand sebelumnya).
    if (!window.localStorage.getItem(STORAGE_KEY)) {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) window.localStorage.setItem(STORAGE_KEY, legacy);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidItem);
  } catch {
    return fallback;
  }
}

function isValidItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === "string" &&
    typeof item.slug === "string" &&
    typeof item.name === "string" &&
    typeof item.price === "number" &&
    typeof item.imageUrl === "string" &&
    typeof item.stock === "number" &&
    typeof item.quantity === "number" &&
    item.quantity > 0
  );
}

function emit() {
  for (const listener of listeners) listener();
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  clientSnapshot = { items: readStorage(), hydrated: true };
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    clientSnapshot = { items: readStorage(), hydrated: true };
    emit();
  });
}

function subscribe(listener: () => void) {
  ensureLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  ensureLoaded();
  return clientSnapshot;
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

function commit(items: CartItem[]) {
  clientSnapshot = { items, hydrated: true };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    storageWriteFailed = false;
  } catch {
    storageWriteFailed = true;
    // localStorage penuh/diblokir: keranjang tetap jalan di memori.
  }
  emit();
}

type CartContextValue = {
  items: CartItem[];
  hydrated: boolean;
  count: number;
  subtotal: number;
  add: (product: CartInput, quantity?: number) => number;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  removeOrderedItems: (orderedItems: Pick<CartItem, "productId" | "quantity">[]) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { items, hydrated } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  // Toast singkat agar pembeli ngeh barangnya masuk keranjang.
  const { lang } = useStorePrefs();
  const [notice, setNotice] = useState<{ addedAt: number; pathname: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const add = useCallback((product: CartInput, quantity = 1) => {
    if (product.stock <= 0) return 0;
    const current = getSnapshot().items;
    const cap = Math.min(product.stock, MAX_QUANTITY);
    const existing = current.find((item) => item.productId === product.id);
    const added = Math.max(0, Math.min(quantity, cap - (existing?.quantity ?? 0)));
    if (added > 0) setNotice({ addedAt: Date.now(), pathname });

    if (existing) {
      commit(
        current.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                price: product.price,
                stock: product.stock,
                quantity: Math.min(item.quantity + quantity, cap),
              }
            : item,
        ),
      );
      return added;
    }

    commit([
      ...current,
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
        quantity: Math.min(quantity, cap),
      },
    ]);
    return added;
  }, [pathname]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    commit(
      clientSnapshot.items.map((item) =>
        item.productId === productId
          ? {
              ...item,
              quantity: Math.max(1, Math.min(quantity, item.stock, MAX_QUANTITY)),
            }
          : item,
      ),
    );
  }, []);

  const remove = useCallback((productId: string) => {
    commit(clientSnapshot.items.filter((item) => item.productId !== productId));
  }, []);

  const removeOrderedItems = useCallback((orderedItems: Pick<CartItem, "productId" | "quantity">[]) => {
    const quantities = new Map(orderedItems.map((item) => [item.productId, item.quantity]));
    // Perubahan tab lain bisa tersimpan sebelum event storage diterima.
    const snapshot = getSnapshot().items;
    const current = storageWriteFailed ? snapshot : readStorage(snapshot);
    commit(current.flatMap((item) => {
      const ordered = quantities.get(item.productId);
      if (!ordered) return [item];
      const quantity = item.quantity - ordered;
      return quantity > 0 ? [{ ...item, quantity }] : [];
    }));
  }, []);

  const clear = useCallback(() => commit([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      add,
      setQuantity,
      remove,
      removeOrderedItems,
      clear,
    }),
    [items, hydrated, add, setQuantity, remove, removeOrderedItems, clear],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <div role="status">
        {notice?.pathname === pathname && (
          <div
            key={notice.addedAt}
            className="toast-in pointer-events-none fixed inset-x-4 bottom-6 z-50 mx-auto flex max-w-sm items-center gap-2.5 rounded-md bg-ink px-4 py-3 text-sm text-paper shadow-lift sm:right-6 sm:left-auto sm:mx-0"
          >
            <Check className="size-4 shrink-0 text-accent" aria-hidden />
            <span>{translate(lang, "toast.addedFull")}</span>
          </div>
        )}
      </div>
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart harus dipakai di dalam <CartProvider>.");
  return context;
}
