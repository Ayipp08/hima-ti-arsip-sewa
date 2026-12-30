import type { CSSProperties } from "react";
import { Globe, Mail } from "lucide-react";
import { SiInstagram, SiTiktok, SiYoutube } from "react-icons/si";
import { ACTIVE_SOCIAL_LINKS, SOCIAL_LINKS, type SocialIconKey } from "@/config/brand";
import { cn } from "@/lib/utils";

const ICONS: Record<SocialIconKey, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  instagram: SiInstagram,
  tiktok: SiTiktok,
  youtube: SiYoutube,
  globe: Globe,
  mail: Mail,
};

interface SocialLinksProps {
  variant?: "default" | "footer";
  className?: string;
  /** Tampilkan kanal nonaktif sebagai slot "segera hadir" (opsional). */
  onlyActive?: boolean;
}

/**
 * Chip media sosial brutalist: ikon resmi platform + nama kanal + handle.
 * Daftar kanal bersumber dari SOCIAL_LINKS di src/config/brand.ts.
 */
export function SocialLinks({
  variant = "default",
  className,
  onlyActive = true,
}: SocialLinksProps) {
  const links = onlyActive ? ACTIVE_SOCIAL_LINKS : SOCIAL_LINKS;
  return (
    <>
      {links.map((link) => {
        const Icon = ICONS[link.icon] ?? Globe;
        const label = `${link.name}${link.handle ? ` ${link.handle}` : ""}`;
        if (!link.url) return null;
        return (
          <a
            key={link.name}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            className={cn(
              "social-chip",
              variant === "footer" && "social-chip--footer",
              className,
            )}
            style={{ "--brand-color": link.brandColor } as CSSProperties}
          >
            <Icon aria-hidden />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="font-mono text-[0.58rem] font-semibold uppercase tracking-[0.1em] opacity-70">
                {link.name}
              </span>
              <span className="truncate text-[0.78rem] font-bold">{link.handle}</span>
            </span>
          </a>
        );
      })}
    </>
  );
}
