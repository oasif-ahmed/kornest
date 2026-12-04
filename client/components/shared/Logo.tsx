import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { BRAND_NAME } from "@shared/brand";

const LOGO_LIGHT = "/branding/kornest-logo-light.svg";
const LOGO_DARK = "/branding/kornest-logo-dark.svg";
const ICON_LIGHT = "/branding/kornest-icon-light.svg";
const ICON_DARK = "/branding/kornest-icon-dark.svg";

const sizeConfig = {
  sm: { wrap: "h-7", logo: "h-7", icon: "h-7 w-7" },
  md: { wrap: "h-9", logo: "h-9", icon: "h-9 w-9" },
  lg: { wrap: "h-12", logo: "h-11", icon: "h-11 w-11" },
} as const;

export interface LogoProps {
  className?: string;
  size?: keyof typeof sizeConfig;
  imgClassName?: string;
  href?: string | null;
  /**
   * Force the dark/dark-blue logo (white wordmark) — for dark hero/footer backgrounds.
   * When unset, follows light/dark theme automatically.
   */
  invert?: boolean;
  /** Show icon mark only (no wordmark) */
  iconOnly?: boolean;
}

export function Logo({
  className,
  size = "md",
  imgClassName,
  href = "/",
  invert = false,
  iconOnly = false,
}: LogoProps) {
  const s = sizeConfig[size];

  const lightSrc = iconOnly ? ICON_LIGHT : LOGO_LIGHT;
  const darkSrc = iconOnly ? ICON_DARK : LOGO_DARK;

  const content = (
    <span
      className={cn(
        "inline-flex items-center shrink-0",
        s.wrap,
        className,
        imgClassName
      )}
      role="img"
      aria-label={BRAND_NAME}
    >
      {invert ? (
        <img
          src={darkSrc}
          alt={BRAND_NAME}
          className={cn(iconOnly ? s.icon : s.logo, "w-auto object-contain")}
        />
      ) : (
        <>
          <img
            src={lightSrc}
            alt={BRAND_NAME}
            className={cn(
              iconOnly ? s.icon : s.logo,
              "w-auto object-contain dark:hidden"
            )}
          />
          <img
            src={darkSrc}
            alt=""
            aria-hidden
            className={cn(
              iconOnly ? s.icon : s.logo,
              "hidden w-auto object-contain dark:block"
            )}
          />
        </>
      )}
    </span>
  );

  if (href) {
    return (
      <Link
        to={href}
        className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {content}
      </Link>
    );
  }

  return content;
}
