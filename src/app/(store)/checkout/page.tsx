import { CheckoutForm } from "@/components/checkout/checkout-form";
import { StoreText } from "@/components/layout/store-preferences";

export const metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div className="checkout-page">
      <header className="mb-6">
        <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="checkout.title" /></h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          <StoreText id="checkout.intro" />
        </p>
      </header>
      <CheckoutForm />
    </div>
  );
}
