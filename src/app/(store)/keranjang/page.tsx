import { CartView } from "@/components/cart/cart-view";
import { StoreText } from "@/components/layout/store-preferences";

export const metadata = { title: "Keranjang" };

export default function CartPage() {
  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="cart.title" /></h1>
        <p className="mt-2 text-muted-foreground">
          <StoreText id="cart.intro" />
        </p>
      </header>
      <CartView />
    </div>
  );
}
