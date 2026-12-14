import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variants: Record<Variant, string> = {
  primary: "bg-purple-core text-white hover:bg-purple-600",
  secondary: "border border-line bg-surface text-ink hover:border-purple-300",
  ghost: "bg-transparent text-ink hover:bg-surface",
  danger: "border border-line bg-transparent text-ink hover:border-purple-300 hover:bg-surface",
};

const sizes: Record<Size, string> = {
  md: "min-h-[44px] px-5 py-2.5 text-sm",
  sm: "min-h-[38px] px-4 py-2 text-xs",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={`btn-hover-lift inline-flex cursor-pointer items-center justify-center gap-2 rounded-control font-body font-medium transition-[transform,background-color,border-color,color] duration-150 [transition-timing-function:var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
