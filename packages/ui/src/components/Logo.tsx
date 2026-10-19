import { BRAND_INK, JADE, STAR } from "../brand/colors";

export interface LogoMarkProps {
  /** Côté de l'icône en pixels. */
  size?: number;
  className?: string;
}

/**
 * Icône « espaces modulaires » de Novaskul (mêmes tracés que `brand/logo.ts`, utilisé par le
 * site) : trois carrés jade et l'étoile jaune. Décorative : le nom accessible vient du texte.
 */
export function LogoMark({ size = 32, className = "" }: LogoMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="2" width="24" height="24" rx="7" fill={JADE[500]} />
      <rect x="2" y="30" width="24" height="24" rx="7" fill={JADE[600]} />
      <rect x="30" y="30" width="24" height="24" rx="7" fill={JADE[300]} />
      <path d="M42 2Q44 12 54 14Q44 16 42 26Q40 16 30 14Q40 12 42 2Z" fill={STAR} />
    </svg>
  );
}

export interface LogoProps extends LogoMarkProps {
  /** `dark` : sur fond sombre (texte clair). */
  tone?: "light" | "dark";
  /** Libellé discret sous le nom (ex. nom de l'établissement, rôle). */
  subtitle?: string;
}

/** Logo complet : icône + wordmark `nova` `skul`, comme sur le site vitrine. */
export function Logo({ size = 32, tone = "light", subtitle, className = "" }: LogoProps) {
  const ink = tone === "dark" ? "#FFFFFF" : BRAND_INK;
  const skul = tone === "dark" ? JADE[300] : JADE[600];
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <LogoMark size={size} className="shrink-0" />
      <span className="min-w-0">
        <span className="block text-[1.3rem] font-medium leading-none tracking-[-0.5px]">
          <span style={{ color: ink }}>nova</span>
          <span style={{ color: skul }}>skul</span>
        </span>
        {subtitle && (
          <span
            className={`mt-1 block truncate text-caption ${tone === "dark" ? "text-brand-100/80" : "text-neutral-500"}`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
