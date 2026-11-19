/**
 * Supabase trả tối đa 1000 dòng mỗi lần (`.limit()` lớn hơn cũng bị cắt).
 * Hàm này đọc lần lượt từng trang 1000 dòng cho tới hết (tối đa `max` dòng).
 *   const rows = await fetchAll((a, b) => supabase.from("items").select("*").order("name").range(a, b));
 */
export async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  max = 20000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}
