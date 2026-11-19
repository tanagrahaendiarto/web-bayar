import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const variantStyles: Record<ButtonVariant, string> = {
  // CTA utama = amber + teks ink (kontras ±7:1, aman untuk aksesibilitas).
  // Flat: tanpa bayangan inset, sesuai arah editorial.
  primary: "bg-accent text-ink hover:bg-accent-strong",
  secondary:
    "bg-surface text-ink border border-border-strong hover:border-ink/40 hover:bg-muted",
  ghost: "text-ink hover:bg-muted",
  danger: "bg-danger text-white hover:brightness-90",
};

const sizeStyles: Record<ButtonSize, string> = {
  // min 44px untuk target sentuh di HP
  sm: "h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
};

export function buttonStyles(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
) {
  return cn(
    "inline-flex cursor-pointer items-center justify-center rounded-md font-medium transition-colors duration-150",
    "disabled:pointer-events-none disabled:opacity-50",
    variantStyles[variant],
    sizeStyles[size],
    className,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles(variant, size, className)}
      {...props}
    />
  );
}
