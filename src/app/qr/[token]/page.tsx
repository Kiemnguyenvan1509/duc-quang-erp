import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ELEVATOR_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import type { Database } from "@/types/database";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Báo sự cố thang máy", robots: { index: false, follow: false } };

interface Info {
  code: string; label: string | null; location: string | null; building: string;
  status: Database["public"]["Enums"]["elevator_status"]; last_maintenance: string | null; next_maintenance: string | null;
  open_incident: boolean; under_contract: boolean; hotline: string | null;
}

/** Trang mở ra khi quét tem QR trên thang. Công khai; nhân viên đã đăng nhập có nút mở hồ sơ. */
export default async function QrPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data }, { data: auth }] = await Promise.all([
    supabase.rpc("public_elevator_info", { p_token: token }),
    supabase.auth.getUser(),
  ]);
  const info = data as Info | null;
  const staffElevator = auth.user
    ? (await supabase.from("elevators").select("id").eq("public_token", token).is("deleted_at", null).maybeSingle()).data
    : null;

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <header className="bg-charcoal text-white px-4 py-3 flex items-center gap-2">
        <Icon name="elevator" className="text-gold" />
        <span className="font-semibold">Đức Quang Elevator</span>
      </header>
      <div className="max-w-lg mx-auto p-4 space-y-4">
        {!info ? (
          <div className="bg-surface border border-line rounded-lg p-6 text-center space-y-2">
            <Icon name="qr_code_2" className="text-[40px] text-muted" />
            <h1 className="text-[18px] font-semibold">Mã QR không còn hiệu lực</h1>
            <p className="text-muted">Tem có thể đã được thay. Vui lòng liên hệ ban quản lý tòa nhà hoặc Đức Quang Elevator.</p>
          </div>
        ) : (
          <>
            {staffElevator && (
              <Link href={`/thang-may/${staffElevator.id}`} className="flex items-center justify-between gap-2 bg-charcoal text-white rounded-lg px-4 py-3">
                <span className="flex items-center gap-2"><Icon name="badge" className="text-gold" />Bạn đang đăng nhập · Mở hồ sơ thang</span>
                <Icon name="arrow_forward" />
              </Link>
            )}
            {info.hotline && (
              <a href={`tel:${info.hotline.replace(/[^\d+]/g, "")}`} className="flex items-center justify-center gap-2 h-14 rounded-lg bg-danger text-white font-bold text-[17px]">
                <Icon name="call" />Có người kẹt? Gọi ngay {info.hotline}
              </a>
            )}
            <section className="bg-surface border border-line rounded-lg p-4">
              <div className="text-[12px] uppercase font-semibold text-muted">Thang máy</div>
              <h1 className="tnum text-[24px] font-bold">{info.code}</h1>
              <p className="text-muted">{[info.building, info.location, info.label].filter(Boolean).join(" · ")}</p>
              <dl className="grid grid-cols-2 gap-3 mt-3 text-[14px]">
                <div><dt className="text-muted text-[12px]">Tình trạng</dt><dd className="font-medium">{ELEVATOR_STATUS[info.status].label}</dd></div>
                <div><dt className="text-muted text-[12px]">Bảo trì gần nhất</dt><dd className="font-medium tnum">{formatDate(info.last_maintenance)}</dd></div>
                {info.under_contract && <div><dt className="text-muted text-[12px]">Lịch bảo trì tới</dt><dd className="font-medium tnum">{formatDate(info.next_maintenance)}</dd></div>}
              </dl>
              {info.open_incident && (
                <p className="mt-3 text-[13px] rounded bg-warning/10 text-warning-ink px-3 py-2">Thang đang có sự cố được kỹ thuật xử lý. Bạn vẫn có thể báo thêm thông tin.</p>
              )}
            </section>
            <section className="bg-surface border border-line rounded-lg p-4">
              <h2 className="text-[18px] font-semibold mb-3">Báo sự cố</h2>
              <ReportForm token={token} />
            </section>
            <p className="text-center text-[12px] text-muted">Thông tin chỉ dùng để Đức Quang Elevator xử lý sự cố thang máy này.</p>
          </>
        )}
      </div>
    </main>
  );
}
