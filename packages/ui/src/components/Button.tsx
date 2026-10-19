import { type ButtonHTMLAttributes, forwardRef } from "react";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gradient";
type Size = "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 disabled:bg-neutral-300",
  secondary:
    "bg-white text-neutral-800 border border-neutral-300 hover:bg-neutral-50 active:bg-neutral-100 disabled:text-neutral-400",
  ghost: "bg-transparent text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200 disabled:text-neutral-400",
  danger: "bg-danger-600 text-white hover:bg-danger-700 active:bg-danger-700 disabled:bg-neutral-300",
  // Réservé aux actions "vedette" (ex. créer un établissement, confirmer un jalon) — pas pour un
  // usage systématique, sinon l'effet de mise en avant se dilue (section 12).
  gradient:
    "bg-gradient-to-b from-brand-700 to-brand-800 text-white shadow-glow hover:from-brand-800 hover:to-brand-900 active:from-brand-800 active:to-brand-900 disabled:from-neutral-300 disabled:to-neutral-300 disabled:shadow-none",
};

const sizeClasses: Record<Size, string> = {
  md: "min-h-touch px-4 text-body",
  lg: "min-h-[52px] px-5 text-body",
};

/**
 * Bouton de base : état par défaut/survol/focus/actif/désactivé/chargement explicitement conçus
 * (section 12), léger effet d'échelle au tap (section 11), cible tactile >= 44px (section 13).
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, fullWidth = false, disabled, className = "", children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium",
        "transition ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? "w-full" : "",
        className,
      ].join(" ")}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
});
