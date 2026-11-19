import { CartView } from "@/components/cart/cart-view";

export const metadata = { title: "Keranjang" };

export default function CartPage() {
  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <p className="text-sm font-medium text-primary">Keranjang</p>
        <h1 className="mt-2 text-3xl font-semibold md:text-4xl">Barang pilihanmu</h1>
        <p className="mt-2 text-muted-foreground">
          Keranjang tersimpan di perangkat ini. Harga final tetap dihitung ulang saat
          pesanan dibuat.
        </p>
      </header>
      <CartView />
    </div>
  );
}
