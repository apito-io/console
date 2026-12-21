import type { ProjectFile } from "../../types/projectFile";
import { formatBytes } from "../../lib/format";

export function formatStorageLimit(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb > 0 && gb < 1024) {
    const rounded = Math.round(gb * 10) / 10;
    return `${rounded} GB`;
  }
  return formatBytes(bytes);
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hr ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  return date.toLocaleDateString();
}

export function isImageFile(file: ProjectFile): boolean {
  if (file.file_type === "media") {
    return true;
  }
  const ct = (file.content_type ?? "").toLowerCase();
  return ct.startsWith("image/");
}

export function displayFileName(file: ProjectFile): string {
  const base = file.file_name?.trim() || "file";
  const ext = file.file_extension?.trim();
  if (!ext) {
    return base;
  }
  if (base.toLowerCase().endsWith(`.${ext.toLowerCase()}`)) {
    return base;
  }
  return `${base}.${ext}`;
}

export const FILE_TYPE_OPTIONS = [
  { label: "All types", value: "" },
  { label: "Media", value: "media" },
  { label: "PDF", value: "pdf" },
  { label: "Documents", value: "document" },
  { label: "Other", value: "other" },
] as const;

export const UPLOAD_FILE_TYPE_OPTIONS = FILE_TYPE_OPTIONS.filter(
  (opt) => opt.value !== ""
);
