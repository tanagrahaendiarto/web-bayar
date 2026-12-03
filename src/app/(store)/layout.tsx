import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart/cart-provider";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { StoreText } from "@/components/layout/store-preferences";

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <Navbar />
      <div className="border-b border-border bg-warning-soft text-warning">
        <p className="container-page py-2 text-xs sm:text-sm"><StoreText id="staging.banner" /></p>
      </div>
      <main className="flex-1">{children}</main>
      <Footer />
    </CartProvider>
  );
}
