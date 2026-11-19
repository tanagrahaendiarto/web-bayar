import { CheckoutForm } from "@/components/checkout/checkout-form";

export const metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <p className="text-sm font-medium text-primary">Checkout</p>
        <h1 className="mt-2 text-3xl font-semibold md:text-4xl">Selesaikan pesanan</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          Isi data penerima. Setelah pesanan dibuat, kamu akan mendapat nomor pesanan
          dan diarahkan ke halaman pembayaran QRIS.
        </p>
      </header>
      <CheckoutForm />
    </div>
  );
}
