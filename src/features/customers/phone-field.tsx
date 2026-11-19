"use client";

import Link from "next/link";
import { useState } from "react";
import { TextField } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { createClient } from "@/lib/supabase/client";

type Match = { id: string; code: string; name: string; owner_name: string | null; is_visible: boolean };

/** Ô số điện thoại có kiểm tra trùng ngay khi nhập xong. */
export function PhoneField({ defaultValue, excludeId }: { defaultValue?: string; excludeId?: string }) {
  const [match, setMatch] = useState<Match | null>(null);

  async function check(phone: string) {
    if (phone.replace(/\D/g, "").length < 8) return setMatch(null);
    const { data } = await createClient().rpc("find_customer_by_phone", { p_phone: phone });
    const hit = (data ?? []).find((m) => m.id !== excludeId) ?? null;
    setMatch(hit);
  }

  return (
    <div>
      <TextField
        name="phone"
        label="Số điện thoại"
        required
        type="tel"
        defaultValue={defaultValue}
        placeholder="0912 345 678"
        onBlur={(e) => check(e.currentTarget.value)}
      />
      {match && (
        <div className="mt-2 flex gap-2 text-[12px] text-warning-ink bg-warning/8 border border-warning/20 rounded px-3 py-2">
          <Icon name="warning" className="text-[16px]" />
          <span>
            Số này đã thuộc khách{" "}
            {match.is_visible ? (
              <Link href={`/khach-hang/${match.id}`} className="font-semibold underline">{match.name} ({match.code})</Link>
            ) : (
              <strong>{match.name} ({match.code})</strong>
            )}
            {match.owner_name ? <>, đang do <strong>{match.owner_name}</strong> chăm sóc.</> : ", chưa có người phụ trách."}
          </span>
        </div>
      )}
    </div>
  );
}
