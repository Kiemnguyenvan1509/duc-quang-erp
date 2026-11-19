import "server-only";
import { getTechnicianOptions } from "@/features/common";
import { createClient } from "@/lib/supabase/server";

/** Dữ liệu cho các ô chọn trong form hồ sơ thang máy. */
export async function getElevatorFormOptions() {
  const supabase = await createClient();
  const [{ data: projects }, { data: contracts }, technicians] = await Promise.all([
    supabase.from("projects").select("id, code, name").is("deleted_at", null).order("created_at", { ascending: false }).limit(500),
    supabase.from("contracts").select("id, code, title, customer:customers(name)").eq("contract_type", "maintenance")
      .in("status", ["approved", "active"]).is("deleted_at", null).order("created_at", { ascending: false }).limit(500),
    getTechnicianOptions(),
  ]);
  return {
    projects: (projects ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
    contracts: (contracts ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.customer?.name ?? c.title}` })),
    technicians,
  };
}
