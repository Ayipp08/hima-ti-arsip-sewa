import type { ReactNode } from "react";
import {
  STATUS_BARANG_META,
  STATUS_SURAT_META,
  type StatusBarang,
  type StatusSurat,
  type Tone,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

interface ToneBadgeProps {
  tone: Tone;
  children: ReactNode;
  solid?: boolean;
  large?: boolean;
  className?: string;
  title?: string;
}

export function ToneBadge({ tone, children, solid, large, className, title }: ToneBadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        "badge",
        `badge--${tone}`,
        solid && "badge--solid",
        large && "badge--lg",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SuratBadge({
  status,
  short,
  solid,
  large,
  className,
}: {
  status: StatusSurat;
  short?: boolean;
  solid?: boolean;
  large?: boolean;
  className?: string;
}) {
  const meta = STATUS_SURAT_META[status];
  return (
    <ToneBadge
      tone={meta.tone}
      solid={solid}
      large={large}
      className={className}
      title={meta.description}
    >
      {short ? meta.short : meta.label}
    </ToneBadge>
  );
}

export function BarangBadge({
  status,
  short,
  solid,
  large,
  className,
}: {
  status: StatusBarang;
  short?: boolean;
  solid?: boolean;
  large?: boolean;
  className?: string;
}) {
  const meta = STATUS_BARANG_META[status];
  return (
    <ToneBadge
      tone={meta.tone}
      solid={solid}
      large={large}
      className={className}
      title={meta.description}
    >
      {short ? meta.short : meta.label}
    </ToneBadge>
  );
}
