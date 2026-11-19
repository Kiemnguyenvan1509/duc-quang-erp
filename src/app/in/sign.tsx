/** Ô ký tên trên các bản in (biên bản, phiếu kho, giấy báo). */
export function Sign({ title, name, sub }: { title: string; name?: string | null; sub?: string }) {
  return (
    <div>
      <div className="font-semibold">{title}</div>
      <div className="text-muted text-[12px]">(Ký, ghi rõ họ tên)</div>
      <div className="h-16" />
      <div>{name}</div>
      {sub && <div className="text-[11px] text-muted tnum">{sub}</div>}
    </div>
  );
}
