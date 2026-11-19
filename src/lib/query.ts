/** Làm sạch từ khóa trước khi đưa vào bộ lọc .or() của PostgREST. */
export function searchTerm(q: string | undefined): string | undefined {
  const s = q?.replace(/[%,()*\\"]/g, " ").trim();
  return s ? s : undefined;
}

export const PAGE_SIZE = 30;

export function pageRange(page: string | undefined) {
  const n = Number.parseInt(page ?? "", 10);
  const p = Number.isFinite(n) && n > 0 ? n : 1;
  return { page: p, from: (p - 1) * PAGE_SIZE, to: p * PAGE_SIZE - 1 };
}

/** Chỉ cho phép đường dẫn nội bộ dạng "/...", chặn "//..." và "/\...". */
export function isInternalPath(path: string | undefined | null): path is string {
  return Boolean(path && /^\/(?![/\\])/.test(path));
}

export type SearchParams = Promise<Record<string, string | undefined>>;
