import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { BarList, MonthBars, SERIES } from "@/features/dashboard/charts";
import { MyWork } from "@/features/dashboard/my-work";
import { DateRangeForm, readRange } from "@/features/reports/date-range";
import { requirePermission } from "@/lib/auth/guard";
import { CONTRACT_TYPE, CUSTOMER_SOURCE, ELEVATOR_STATUS } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoneyShort, formatVnd } from "@/lib/utils";
import type { Database } from "@/types/database";

export const metadata: Metadata = { title: "Tổng quan" };

type E = Database["public"]["Enums"];
interface Stats {
  sales?: {
    contracts_count: number; contracts_value: number; quotations_sent: number; quotations_pending: number;
    opps_won: number; opps_lost: number; pipeline_value: number; pipeline_count: number;
    by_type: { type: E["contract_type"]; value: number; count: number }[];
    by_staff: { name: string; value: number; count: number; target: number }[];
    series: { month: string; value: number }[];
  };
  customers?: { total: number; new_in_period: number; uncontacted: number; no_activity: number; follow_up_today: number; by_source: Partial<Record<E["customer_source"], number>> };
  operations?: {
    planned: number; done: number; overdue: number; unassigned: number; pending_approval: number;
    incidents: number; incidents_open: number; trapped: number;
    elevators: Partial<Record<E["elevator_status"], number>>;
    by_technician: { name: string; done: number; open: number; overdue: number }[];
  };
  finance?: {
    received: number; paid: number; receivable_outstanding: number; receivable_overdue: number; overdue_count: number;
    payable_outstanding: number; drafts: number;
    top_debtors: { id: string; name: string; remain: number; overdue: number | null }[];
    series: { month: string; received: number; paid: number }[];
  };
  warehouse?: { items: number; low_stock: number; stock_value: number; pending: number };
}

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("dashboard");
  const p = user.permissions;
  const sp = await searchParams;
  const { from, to, period } = readRange(sp);
  const companyWide = p.dashboard?.VIEW === "ALL";
  const dep = companyWide && sp.dep ? sp.dep : undefined;
  const supabase = await createClient();
  const [{ data, error }, { data: departments }] = await Promise.all([
    supabase.rpc("dashboard_stats", { p_from: from, p_to: to, p_department: dep }),
    companyWide ? supabase.from("departments").select("id, name").order("name") : Promise.resolve({ data: [] }),
  ]);
  const s = (data ?? {}) as Stats;
  const isTechnician = user.roles.some((r) => r.code === "TECHNICIAN") || p.maintenance?.VIEW === "ASSIGNED";
  const scopeNote = companyWide ? "toàn công ty" : p.dashboard?.VIEW === "DEPARTMENT" ? "phòng ban của bạn" : "dữ liệu của bạn";

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-line rounded-lg p-4 lg:p-6 shadow-card">
        <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold">Tổng quan</h1>
        <p className="text-muted mt-1">Xin chào {user.fullName}. Số liệu {scopeNote}, kỳ <span className="tnum">{formatDate(from)} – {formatDate(to)}</span>.</p>
      </div>
      {isTechnician && <MyWork userId={user.id} />}
      <DateRangeForm from={from} to={to} period={period} basePath="/tong-quan" extra={{ dep }}>
        {companyWide && (
          <select name="dep" defaultValue={dep ?? ""} className="h-9 px-3 border border-line rounded bg-surface" aria-label="Phòng ban">
            <option value="">Mọi phòng ban</option>
            {(departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
      </DateRangeForm>
      {error && <p className="text-danger-ink">Không tải được số liệu: {error.message}</p>}

      {s.sales && (
        <Section title="Kinh doanh" icon="handshake" href="/kinh-doanh">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard accent label="Giá trị HĐ ký" value={formatMoneyShort(s.sales.contracts_value)} icon="contract" hint={`${s.sales.contracts_count} hợp đồng trong kỳ`} />
            <KpiCard label="Cơ hội đang theo" value={s.sales.pipeline_count} icon="filter_alt" hint={`Giá trị dự kiến ${formatMoneyShort(s.sales.pipeline_value)}`} />
            <KpiCard label="Tỷ lệ chốt" value={pct(s.sales.opps_won, s.sales.opps_won + s.sales.opps_lost)} icon="trending_up" hint={`${s.sales.opps_won} thắng · ${s.sales.opps_lost} thất bại`} />
            <KpiCard label="Báo giá" value={s.sales.quotations_sent} icon="request_quote" hint={`Đã gửi trong kỳ · ${s.sales.quotations_pending} chờ duyệt`} />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="xl:col-span-2">
              <CardHeader title="Giá trị hợp đồng ký theo tháng" description="6 tháng tính đến cuối kỳ" />
              <MonthBars data={s.sales.series} series={[{ key: "value", label: "Giá trị HĐ", color: SERIES.a }]} />
            </Card>
            <Card>
              <CardHeader title="Doanh số theo nhân viên" description="Vạch đen = chỉ tiêu KPI" />
              <BarList rows={s.sales.by_staff.map((x) => ({ label: x.name, value: Number(x.value), target: Number(x.target) || undefined, sub: `${x.count} HĐ` }))} />
              {!!s.sales.by_type.length && (
                <div className="px-5 pb-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted border-t border-line pt-3">
                  {s.sales.by_type.map((t) => <span key={t.type}>{CONTRACT_TYPE[t.type]}: <strong className="text-ink tnum">{formatMoneyShort(Number(t.value))}</strong></span>)}
                </div>
              )}
            </Card>
          </div>
        </Section>
      )}

      {s.operations && (
        <Section title="Vận hành kỹ thuật" icon="build_circle" href="/bao-tri">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard accent label="Phiếu hoàn thành" value={`${s.operations.done}/${s.operations.planned}`} icon="task_alt" hint={`Tỷ lệ ${pct(s.operations.done, s.operations.planned)} phiếu trong kỳ`} />
            <KpiCard label="Quá hạn" value={s.operations.overdue} icon="schedule" tone={s.operations.overdue ? "danger" : undefined}
              hint={<Link href="/bao-tri?view=overdue" className="hover:underline">Xem phiếu quá hạn →</Link>} />
            <KpiCard label="Chờ duyệt biên bản" value={s.operations.pending_approval} icon="fact_check" hint={`${s.operations.unassigned} phiếu chưa giao`} />
            <KpiCard label="Sự cố đang mở" value={s.operations.incidents_open} icon="warning" tone={s.operations.incidents_open ? "danger" : undefined}
              hint={`${s.operations.incidents} báo trong kỳ${s.operations.trapped ? ` · ${s.operations.trapped} kẹt người` : ""}`} />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="xl:col-span-2">
              <CardHeader title="Phiếu hoàn thành theo kỹ thuật viên" description="Phiếu có ngày thực hiện trong kỳ" />
              <BarList money={false} rows={s.operations.by_technician.map((t) => ({
                label: t.name, value: t.done, sub: `${t.open} đang làm${t.overdue ? ` · ${t.overdue} quá hạn` : ""}`, tone: t.overdue ? "danger" : undefined,
              }))} />
            </Card>
            <Card>
              <CardHeader title="Tình trạng thang máy" description="Hiện tại" />
              <ul className="p-5 space-y-2">
                {(Object.keys(ELEVATOR_STATUS) as E["elevator_status"][]).map((k) => (
                  <li key={k} className="flex justify-between text-[13px]">
                    <span>{ELEVATOR_STATUS[k].label}</span>
                    <span className={`tnum font-semibold ${k === "faulty" && s.operations!.elevators[k] ? "text-danger-ink" : ""}`}>{s.operations!.elevators[k] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </Section>
      )}

      {s.finance && (
        <Section title="Tài chính" icon="payments" href="/cong-no">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard accent label="Đã thu trong kỳ" value={formatMoneyShort(s.finance.received)} icon="south_west" hint={formatVnd(s.finance.received)} />
            <KpiCard accent label="Đã chi trong kỳ" value={formatMoneyShort(s.finance.paid)} icon="north_east" hint={`Chênh lệch ${formatMoneyShort(s.finance.received - s.finance.paid)}`} />
            <KpiCard label="Phải thu còn nợ" value={formatMoneyShort(s.finance.receivable_outstanding)} icon="account_balance" hint={`Phải trả NCC ${formatMoneyShort(s.finance.payable_outstanding)}`} />
            <KpiCard label="Nợ quá hạn" value={formatMoneyShort(s.finance.receivable_overdue)} icon="running_with_errors" tone={s.finance.receivable_overdue ? "danger" : undefined}
              hint={<Link href="/cong-no/phai-thu?view=overdue" className="hover:underline">{s.finance.overdue_count} khoản →</Link>} />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="xl:col-span-2">
              <CardHeader title="Thu – chi theo tháng" description="Phiếu đã xác nhận · 6 tháng tính đến cuối kỳ" />
              <MonthBars data={s.finance.series} series={[{ key: "received", label: "Thu", color: SERIES.a }, { key: "paid", label: "Chi", color: SERIES.b }]} />
            </Card>
            <Card>
              <CardHeader title="Khách nợ nhiều nhất" />
              <BarList empty="Không có công nợ" rows={s.finance.top_debtors.map((d) => ({
                id: d.id, label: d.name, value: Number(d.remain), sub: d.overdue ? `quá hạn ${formatMoneyShort(Number(d.overdue))}` : undefined, tone: d.overdue ? "danger" : undefined,
              }))} />
            </Card>
          </div>
        </Section>
      )}

      {s.customers && (
        <Section title="Khách hàng" icon="groups" href="/khach-hang">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard accent label="Khách mới trong kỳ" value={s.customers.new_in_period} icon="person_add" hint={`Tổng ${s.customers.total} khách hàng`} />
            <KpiCard label="Chưa được liên hệ" value={s.customers.uncontacted} icon="phone_missed" tone={s.customers.uncontacted ? "danger" : undefined}
              hint={<Link href="/khach-hang?view=uncontacted" className="hover:underline">Cần gọi ngay →</Link>} />
            <KpiCard label="Hẹn gọi lại hôm nay" value={s.customers.follow_up_today} icon="call" />
            <KpiCard label="Lâu không chăm sóc" value={s.customers.no_activity} icon="hourglass_empty" hint="Không có hoạt động gần đây" />
          </div>
          {Object.keys(s.customers.by_source).length > 0 && (
            <Card>
              <CardHeader title="Khách mới theo nguồn" />
              <BarList money={false} rows={(Object.entries(s.customers.by_source) as [E["customer_source"], number][])
                .sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: CUSTOMER_SOURCE[k].label, value: n }))} />
            </Card>
          )}
        </Section>
      )}

      {s.warehouse && (
        <Section title="Kho vật tư" icon="inventory_2" href="/kho">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard accent label="Giá trị tồn kho" value={formatMoneyShort(s.warehouse.stock_value)} icon="account_balance_wallet" hint={`${s.warehouse.items} mã vật tư`} />
            <KpiCard label="Dưới định mức" value={s.warehouse.low_stock} icon="warning" tone={s.warehouse.low_stock ? "danger" : undefined}
              hint={<Link href="/kho?view=low" className="hover:underline">Xem danh sách →</Link>} />
            <KpiCard label="Phiếu chờ duyệt" value={s.warehouse.pending} icon="pending_actions" hint={<Link href="/kho/phieu?view=pending" className="hover:underline">Xuất kho / kiểm kê →</Link>} />
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, icon, href, children }: { title: string; icon: string; href: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-semibold flex items-center gap-2"><Icon name={icon} className="text-gold-dark" />{title}</h2>
        <Link href={href} className="text-[13px] text-muted hover:text-ink">Chi tiết →</Link>
      </div>
      {children}
    </section>
  );
}
