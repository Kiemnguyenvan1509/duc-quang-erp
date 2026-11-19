import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/guard";
import { ELEVATOR_STATUS, WORK_ORDER_TYPE } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/utils";
import { PrintButton } from "../../print-button";
import { Sign } from "../../sign";

export const metadata: Metadata = { title: "Biên bản công việc" };

export default async function PrintWorkOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("maintenance");
  const supabase = await createClient();
  const { data: w } = await supabase
    .from("work_orders")
    .select("*, elevator:elevators(code, brand, model, capacity_kg, floors, location, serial_no), customer:customers(name, address, contact_name, phone), tech:profiles!work_orders_technician_id_fkey(full_name), approver:profiles!work_orders_approved_by_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!w) notFound();
  const { data: materials } = await supabase.from("work_order_materials").select("*").eq("work_order_id", id).order("created_at");

  return (
    <main className="bg-white min-h-screen text-[13px] leading-5 text-black">
      <PrintButton />
      <div className="max-w-[800px] mx-auto p-10 print:p-0">
        <header className="flex justify-between items-start border-b-2 border-gold pb-4">
          <div>
            <div className="text-[20px] font-bold uppercase">Đức Quang Elevator</div>
            <div className="text-muted">Lắp đặt · Bảo trì · Sửa chữa thang máy</div>
          </div>
          <div className="text-right">
            <div className="text-[18px] font-bold uppercase">Biên bản {WORK_ORDER_TYPE[w.type].label.toLowerCase()}</div>
            <div className="tnum">Số: {w.code}</div>
            <div className="tnum">Ngày: {formatDate(w.completed_at ?? w.planned_date)}</div>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 my-5">
          <div>
            <div className="font-semibold uppercase text-[11px] text-muted mb-1">Khách hàng</div>
            <div className="font-semibold">{w.customer?.name}</div>
            <div>{w.customer?.address}</div>
            <div>{w.customer?.contact_name} {w.customer?.phone}</div>
          </div>
          <div>
            <div className="font-semibold uppercase text-[11px] text-muted mb-1">Thiết bị</div>
            <div className="font-semibold tnum">Mã thang: {w.elevator?.code}</div>
            <div>{[w.elevator?.brand, w.elevator?.model].filter(Boolean).join(" ")}{w.elevator?.serial_no && ` · Seri ${w.elevator.serial_no}`}</div>
            <div>{[w.elevator?.capacity_kg && `${w.elevator.capacity_kg} kg`, w.elevator?.floors && `${w.elevator.floors} tầng`, w.elevator?.location].filter(Boolean).join(" · ")}</div>
          </div>
        </section>

        <Block title="Nội dung công việc">{w.title}{w.description && <div className="whitespace-pre-line mt-1">{w.description}</div>}</Block>
        <Block title="Kết quả thực hiện"><div className="whitespace-pre-line min-h-20">{w.result_note}</div></Block>
        <Block title="Tình trạng thang sau xử lý">{w.elevator_condition ? ELEVATOR_STATUS[w.elevator_condition].label : ""}</Block>

        <div className="font-semibold mt-4 mb-2">Vật tư, linh kiện sử dụng</div>
        <table className="w-full border-collapse">
          <thead><tr className="bg-canvas">{["STT", "Vật tư", "ĐVT", "SL", "Ghi chú"].map((h) => <th key={h} className="border border-line px-2 py-1 text-left text-[12px]">{h}</th>)}</tr></thead>
          <tbody>
            {(materials ?? []).map((m, i) => (
              <tr key={m.id}>
                <td className="border border-line px-2 py-1 text-center tnum">{i + 1}</td>
                <td className="border border-line px-2 py-1">{m.material_name}</td>
                <td className="border border-line px-2 py-1">{m.unit}</td>
                <td className="border border-line px-2 py-1 text-right tnum">{Number(m.quantity).toLocaleString("vi-VN")}</td>
                <td className="border border-line px-2 py-1">{m.note}</td>
              </tr>
            ))}
            {!materials?.length && <tr><td colSpan={5} className="border border-line px-2 py-3 text-center text-muted">Không sử dụng vật tư</td></tr>}
          </tbody>
        </table>

        <footer className="grid grid-cols-3 text-center mt-12 gap-4">
          <Sign title="Đại diện khách hàng" name={w.customer_signoff} />
          <Sign title="Kỹ thuật viên thực hiện" name={w.tech?.full_name} />
          <Sign title="Trưởng bộ phận kỹ thuật" name={w.approver?.full_name} sub={w.approved_at ? `Nghiệm thu ${formatDateTime(w.approved_at)}` : undefined} />
        </footer>
      </div>
    </main>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border border-line rounded p-3 mb-3">
      <div className="font-semibold uppercase text-[11px] text-muted mb-1">{title}</div>
      {children}
    </section>
  );
}

