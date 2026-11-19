"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { createClient } from "@/lib/supabase/client";

/** Chụp / chọn ảnh hiện trạng, tải thẳng lên Supabase Storage (RLS kiểm tra quyền). */
export function PhotoUploader({ workOrderId }: { workOrderId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name}: ảnh quá 10MB`);
        continue;
      }
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${workOrderId}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("work-order-photos").upload(path, file, { contentType: file.type });
      if (up.error) {
        setError(`Không tải được ${file.name}: ${up.error.message}`);
        continue;
      }
      const ins = await supabase.from("work_order_photos").insert({ work_order_id: workOrderId, storage_path: path, uploaded_by: user?.id });
      if (ins.error) {
        await supabase.storage.from("work-order-photos").remove([path]);
        setError(ins.error.message);
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => upload(e.target.files)} />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="w-full h-24 border-2 border-dashed border-line rounded-lg flex flex-col items-center justify-center gap-1 text-muted hover:border-gold hover:text-gold-dark disabled:opacity-50"
      >
        <Icon name={busy ? "hourglass_top" : "add_a_photo"} className="text-[28px]" />
        <span className="text-[12px]">{busy ? "Đang tải ảnh…" : "Chụp / chọn ảnh hiện trạng"}</span>
      </button>
      {error && <p className="text-[12px] text-danger-ink mt-1">{error}</p>}
    </div>
  );
}
