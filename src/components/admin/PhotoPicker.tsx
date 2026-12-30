"use client";

import { useId, useRef, type ChangeEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { fileSizeLabel } from "@/lib/utils";

interface PhotoPickerProps {
  files: File[];
  onChange: (files: File[]) => void;
  label?: string;
  hint?: string;
}

/**
 * Pemilih beberapa foto (kondisi keluar/kembali). File disimpan di state
 * pemanggil lalu dikirim bersama FormData saat aksi admin disubmit.
 */
export function PhotoPicker({
  files,
  onChange,
  label = "Tambah foto kondisi (opsional)",
  hint = "JPG, PNG, atau WebP · bisa lebih dari satu · maks. 8 MB per file",
}: PhotoPickerProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []).filter((file) => file.size > 0);
    if (picked.length > 0) {
      const seen = new Set(files.map((file) => `${file.name}|${file.size}|${file.lastModified}`));
      const merged = [...files];
      for (const file of picked) {
        const key = `${file.name}|${file.size}|${file.lastModified}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(file);
        }
      }
      onChange(merged);
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={handleChange}
      />
      <label htmlFor={inputId} className="upload-zone" style={{ minHeight: 100 }}>
        <ImagePlus size={20} aria-hidden className="text-accent" />
        <span className="text-sm font-extrabold">{label}</span>
        <span className="text-xs leading-relaxed text-muted">{hint}</span>
      </label>

      {files.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1.5" aria-label="Foto yang akan diunggah">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center gap-2 border-2 border-border bg-surface px-2.5 py-1.5 text-xs"
            >
              <span className="min-w-0 flex-1 truncate font-semibold">{file.name}</span>
              <span className="shrink-0 font-mono text-[0.66rem] text-muted">
                {fileSizeLabel(file.size)}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-icon shrink-0"
                onClick={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}
                aria-label={`Hapus ${file.name} dari daftar unggahan`}
              >
                <Trash2 size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
