import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

/** Shown where a value is missing. */
export const EMPTY_VALUE = "—";

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"];

/** 1536 → "1.5 KB". Whole numbers from 100 up, so columns stay narrow. */
export function formatBytes(bytes?: number | null, empty = EMPTY_VALUE): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return empty;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text =
    unit === 0 || value >= 100
      ? Math.round(value).toString()
      : value.toFixed(1).replace(/\.0$/, "");
  return `${text} ${BYTE_UNITS[unit]}`;
}

type DateInput = string | number | Date | null | undefined;

function parseDate(value: DateInput): Date | null {
  if (value == null || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "21 Dec 2026". Text that is not a date comes back unchanged. */
export function formatDate(value: DateInput, timeZone?: string): string {
  const date = parseDate(value);
  if (!date) return value ? String(value) : EMPTY_VALUE;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** "21 Dec 2026, 14:05", in the reader's time zone unless one is given. */
export function formatDateTime(value: DateInput, timeZone?: string): string {
  const date = parseDate(value);
  if (!date) return value ? String(value) : EMPTY_VALUE;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/** "3 days ago". */
export function formatRelative(value: DateInput, empty = EMPTY_VALUE): string {
  const date = parseDate(value);
  return date ? dayjs(date).fromNow() : empty;
}

/** "PostgreSQL", "PostgreSQL or MongoDB", "PostgreSQL, MySQL or MongoDB". */
export function joinOr(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/** Keeps both ends of a long id: "01J8ZK…9QXT". */
export function shortId(id?: string | null, head = 6, tail = 4): string {
  if (!id) return EMPTY_VALUE;
  return id.length <= head + tail + 1 ? id : `${id.slice(0, head)}…${id.slice(-tail)}`;
}
