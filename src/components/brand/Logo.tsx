"use client";

import { useState } from "react";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  framed?: boolean;
}

/**
 * Logo organisasi dari konfigurasi terpusat. Bila file tidak ditemukan,
 * tampil wordmark teks agar layout tidak rusak.
 */
export function BrandLogo({ className, framed = true }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={cn("brand-wordmark-fallback", className)} aria-label="HIMA TI POLNES">
        HIMA TI
      </span>
    );
  }
  return (
    <img
      src={BRAND.logoPath}
      alt="Logo HIMA TI POLNES"
      className={cn("brand-logo", framed && "brand-logo--framed", className)}
      onError={() => setFailed(true)}
    />
  );
}
