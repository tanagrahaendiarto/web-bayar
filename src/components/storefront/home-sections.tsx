import { ChevronDown } from "lucide-react";
import { StoreText } from "@/components/layout/store-preferences";
import { siteConfig } from "@/lib/site";

/** 3 langkah nyata (memang berurutan, jadi penomoran di sini informatif). */
export function HowToOrder() {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {[1, 2, 3].map((step) => (
        <li key={step} className="rounded-lg border border-border bg-surface p-4">
          <span className="flex size-9 items-center justify-center rounded-md bg-primary font-[family-name:var(--font-display)] text-sm font-semibold text-on-primary tabular">
            {step}
          </span>
          <h3 className="mt-3 text-base font-semibold"><StoreText id={`home.step${step}`} /></h3>
          <p className="mt-1 text-sm text-muted-foreground"><StoreText id={`home.step${step}Hint`} /></p>
        </li>
      ))}
    </ol>
  );
}

export function Faq() {
  return (
    <div lang="id" className="divide-y divide-border rounded-lg border border-border bg-surface">
      {siteConfig.faq.map((item) => (
        <details key={item.question} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
            {item.question}
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <p className="mt-2 pr-8 text-sm text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
