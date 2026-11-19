import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { CellLink, Empty, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getStaff, staffOptions } from "@/features/common";
import { addActivity, assignCustomer } from "@/features/customers/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import {
  ACTIVITY_TYPE, CONTRACT_STATUS, CONTRACT_TYPE, CUSTOMER_KIND, CUSTOMER_SOURCE,
  ELEVATOR_ORIGIN, ELEVATOR_STATUS, QUOTATION_STATUS, stageLabel,
} from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Chi tiết khách hàng" };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("customers");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("customers")
    .select("*, owner:profiles!customers_owner_id_fkey(full_name), creator:profiles!customers_created_by_fkey(full_name)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!c) notFound();

  const canUpdate = can(p, "customers", "UPDATE");
  const canAssign = can(p, "customers", "ASSIGN");

  const [activities, assignments, opps, quotes, contracts, elevators, projects, salesStaff, debts] = await Promise.all([
    supabase.from("care_activities").select("id, type, content, occurred_at, next_follow_up_at, author:profiles!care_activities_created_by_fkey(full_name)")
      .eq("customer_id", id).order("occurred_at", { ascending: false }).limit(50),
    supabase.from("customer_assignments").select("id, assigned_at, reason, from:profiles!customer_assignments_from_user_fkey(full_name), to:profiles!customer_assignments_to_user_fkey(full_name), by:profiles!customer_assignments_assigned_by_fkey(full_name)")
      .eq("customer_id", id).order("assigned_at", { ascending: false }),
    supabase.from("opportunities").select("id, code, title, stage, expected_value").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("quotations").select("id, code, title, status, total").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("contracts").select("id, code, title, contract_type, status, value").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("elevators").select("id, code, brand, model, origin, status, location").eq("customer_id", id).is("deleted_at", null).order("code"),
    supabase.from("projects").select("id, code, name, status").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    canAssign ? getStaff(["SALES", "SALES_MANAGER"]) : Promise.resolve([]),
    supabase.from("receivables").select("amount, paid_amount, due_date, status").eq("customer_id", id).is("deleted_at", null).neq("status", "cancelled"),
  ]);

  const src = CUSTOMER_SOURCE[c.source];

  return (
    <div className="space-y-4">
      <BackLink href="/khach-hang">Danh sách khách hàng</BackLink>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{c.code}</span>
            <Badge tone={src.tone}>{src.label}</Badge>
            {!c.last_activity_at && <Badge tone="danger">Chưa liên hệ</Badge>}
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{c.name}</h1>
          <p className="text-muted mt-1">
            <Icon name="call" className="text-[16px] align-[-3px]" /> <span className="tnum">{c.phone}</span>
            {c.owner?.full_name && <> · Phụ trách: <strong className="text-ink">{c.owner.full_name}</strong></>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUpdate && <Link href={`/khach-hang/${id}/sua`} className={buttonClass("secondary")}><Icon name="edit" className="text-[18px]" />Sửa</Link>}
          {can(p, "sales", "CREATE") && (
            <>
              <Link href={`/kinh-doanh/co-hoi/moi?customer=${id}`} className={buttonClass("secondary")}><Icon name="trending_up" className="text-[18px]" />Tạo cơ hội</Link>
              <Link href={`/kinh-doanh/bao-gia/moi?customer=${id}`} className={buttonClass("primary")}><Icon name="request_quote" className="text-[18px]" />Tạo báo giá</Link>
            </>
          )}
          {can(p, "customers", "DELETE") && <SoftDeleteForm table="customers" id={id} redirectTo="/khach-hang" />}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Thông tin khách hàng" />
            <div className="p-5">
              <InfoList cols={3} items={[
                { label: "Loại khách", value: CUSTOMER_KIND[c.kind] },
                { label: "Email", value: c.email },
                { label: "Mã số thuế", value: c.tax_code },
                { label: "Người liên hệ", value: c.contact_name && `${c.contact_name}${c.contact_title ? ` (${c.contact_title})` : ""}` },
                { label: "Ghi chú nguồn", value: c.source_note },
                { label: "Người tạo", value: c.creator?.full_name },
                { label: "Địa chỉ", value: c.address },
                { label: "Nhu cầu", value: c.need_note && <span className="whitespace-pre-line">{c.need_note}</span> },
              ]} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Lịch sử chăm sóc" description="Mọi cuộc gọi, gặp mặt, khảo sát được lưu lại để người tiếp nhận sau nắm được." />
            {canUpdate && (
              <div className="p-5 border-b border-line bg-surface-low/50">
                <ActionForm action={addActivity} resetOnSuccess>
                  <input type="hidden" name="customer_id" value={id} />
                  <FormGrid className="md:grid-cols-3">
                    <SelectField name="type" label="Hình thức" options={Object.entries(ACTIVITY_TYPE).map(([value, v]) => ({ value, label: v.label }))} />
                    <TextField name="next_follow_up_at" label="Hẹn gọi lại" type="datetime-local" />
                    {opps.data?.length ? (
                      <SelectField name="opportunity_id" label="Cơ hội liên quan" placeholder="— Không —"
                        options={opps.data.map((o) => ({ value: o.id, label: `${o.code} · ${o.title}` }))} />
                    ) : <div />}
                    <TextAreaField name="content" label="Nội dung" required rows={2} className="md:col-span-3" placeholder="Khách cần gì, đã trao đổi những gì, bước tiếp theo…" />
                  </FormGrid>
                  <div className="mt-3"><SubmitButton size="sm" icon="add">Ghi nhận</SubmitButton></div>
                </ActionForm>
              </div>
            )}
            <ol className="p-5 space-y-4">
              {(activities.data ?? []).map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="grid place-items-center size-8 shrink-0 rounded-full bg-canvas text-gold-dark">
                    <span className="material-symbols-outlined text-[16px]">{ACTIVITY_TYPE[a.type].icon}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] text-muted">
                      <strong className="text-ink">{ACTIVITY_TYPE[a.type].label}</strong> · {a.author?.full_name} · <span className="tnum">{formatDateTime(a.occurred_at)}</span>
                    </div>
                    <p className="whitespace-pre-line mt-0.5">{a.content}</p>
                    {a.next_follow_up_at && (
                      <p className="text-[12px] text-gold-ink mt-1"><Icon name="event" className="text-[14px] align-[-2px]" /> Hẹn gọi lại: <span className="tnum">{formatDateTime(a.next_follow_up_at)}</span></p>
                    )}
                  </div>
                </li>
              ))}
              {!activities.data?.length && <Empty icon="history">Chưa có hoạt động chăm sóc nào</Empty>}
            </ol>
          </Card>

          {can(p, "sales", "VIEW") && (
            <>
              <Card>
                <CardHeader title="Cơ hội kinh doanh" />
                <Table>
                  <THead><Th>Cơ hội</Th><Th>Bước</Th><Th className="text-right">Giá trị dự kiến</Th></THead>
                  <tbody>
                    {(opps.data ?? []).map((o) => (
                      <Tr key={o.id}>
                        <Td><CellLink href={`/kinh-doanh/co-hoi/${o.id}`} sub={o.code}>{o.title}</CellLink></Td>
                        <Td>{stageLabel(o.stage)}</Td>
                        <Td className="text-right tnum">{formatVnd(o.expected_value)}</Td>
                      </Tr>
                    ))}
                    {!opps.data?.length && <EmptyRow colSpan={3} />}
                  </tbody>
                </Table>
              </Card>
              <Card>
                <CardHeader title="Báo giá & Hợp đồng" />
                <Table>
                  <THead><Th>Chứng từ</Th><Th>Loại</Th><Th>Trạng thái</Th><Th className="text-right">Giá trị</Th></THead>
                  <tbody>
                    {(quotes.data ?? []).map((q) => (
                      <Tr key={q.id}>
                        <Td><CellLink href={`/kinh-doanh/bao-gia/${q.id}`} sub={q.code}>{q.title}</CellLink></Td>
                        <Td>Báo giá</Td>
                        <Td><Badge tone={QUOTATION_STATUS[q.status].tone}>{QUOTATION_STATUS[q.status].label}</Badge></Td>
                        <Td className="text-right tnum">{formatVnd(q.total)}</Td>
                      </Tr>
                    ))}
                    {(contracts.data ?? []).map((k) => (
                      <Tr key={k.id}>
                        <Td><CellLink href={`/kinh-doanh/hop-dong/${k.id}`} sub={k.code}>{k.title}</CellLink></Td>
                        <Td>HĐ {CONTRACT_TYPE[k.contract_type].toLowerCase()}</Td>
                        <Td><Badge tone={CONTRACT_STATUS[k.status].tone}>{CONTRACT_STATUS[k.status].label}</Badge></Td>
                        <Td className="text-right tnum">{formatVnd(k.value)}</Td>
                      </Tr>
                    ))}
                    {!quotes.data?.length && !contracts.data?.length && <EmptyRow colSpan={4} />}
                  </tbody>
                </Table>
              </Card>
            </>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Phụ trách & chuyển giao" />
            <div className="p-5 space-y-4">
              <InfoList cols={1} items={[
                { label: "Nhân viên phụ trách", value: c.owner?.full_name ?? "Chưa giao" },
                { label: "Ngày nhận", value: formatDateTime(c.assigned_at) },
                { label: "Chăm sóc gần nhất", value: formatDateTime(c.last_activity_at) },
                { label: "Hẹn gọi lại", value: formatDateTime(c.next_follow_up_at) },
              ]} />
              {canAssign && (
                <ActionForm action={assignCustomer} className="pt-4 border-t border-line space-y-3">
                  <input type="hidden" name="customer_id" value={id} />
                  <SelectField name="to_user" label="Chuyển cho" placeholder="— Chọn nhân viên —" options={staffOptions(salesStaff)} />
                  <TextField name="reason" label="Lý do" />
                  <div className="flex gap-2">
                    <SubmitButton size="sm" name="mode" value="manual" icon="swap_horiz">Chuyển giao</SubmitButton>
                    <SubmitButton size="sm" variant="secondary" name="mode" value="auto" icon="auto_mode">Giao tự động</SubmitButton>
                  </div>
                </ActionForm>
              )}
            </div>
            <ol className="px-5 pb-5 space-y-2 text-[12px] text-muted">
              {(assignments.data ?? []).map((a) => (
                <li key={a.id} className="flex gap-2">
                  <Icon name="swap_horiz" className="text-[14px] mt-0.5" />
                  <span>
                    <span className="tnum">{formatDateTime(a.assigned_at)}</span>:{" "}
                    {a.from?.full_name ? <>{a.from.full_name} → </> : "Giao cho "}
                    <strong className="text-ink">{a.to?.full_name ?? "—"}</strong>
                    {a.by?.full_name && <> (bởi {a.by.full_name})</>}
                    {a.reason && <> · {a.reason}</>}
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          {can(p, "finance", "VIEW") && !!debts.data?.length && (() => {
            const open = debts.data.filter((d) => d.status === "unpaid" || d.status === "partial");
            const left = open.reduce((s, d) => s + Number(d.amount) - Number(d.paid_amount), 0);
            const late = open.filter((d) => d.due_date && d.due_date < vnToday()).reduce((s, d) => s + Number(d.amount) - Number(d.paid_amount), 0);
            return (
              <Card>
                <CardHeader title="Công nợ" />
                <div className="p-5 grid grid-cols-2 gap-4">
                  <div><div className="text-[11px] uppercase font-semibold text-muted">Còn nợ</div><div className="tnum text-[18px] font-bold">{formatVnd(left)}</div></div>
                  <div><div className="text-[11px] uppercase font-semibold text-muted">Quá hạn</div><div className={`tnum text-[18px] font-bold ${late ? "text-danger-ink" : ""}`}>{formatVnd(late)}</div></div>
                </div>
                <div className="px-5 pb-4"><Link className="text-[13px] text-gold-dark hover:underline" href={`/cong-no/phai-thu?customer=${id}&view=all`}>{debts.data.length} khoản phải thu →</Link></div>
              </Card>
            );
          })()}

          {can(p, "elevators", "VIEW") && (
            <Card>
              <CardHeader title="Thang máy" description={`${elevators.data?.length ?? 0} thang`} />
              <ul className="divide-y divide-line">
                {(elevators.data ?? []).map((e) => (
                  <li key={e.id} className="px-5 py-3">
                    <CellLink href={`/thang-may/${e.id}`} sub={[e.brand, e.model, e.location].filter(Boolean).join(" · ")}>{e.code}</CellLink>
                    <div className="flex gap-1 mt-1">
                      <Badge tone={ELEVATOR_STATUS[e.status].tone}>{ELEVATOR_STATUS[e.status].label}</Badge>
                      <Badge tone={ELEVATOR_ORIGIN[e.origin].tone}>{ELEVATOR_ORIGIN[e.origin].label}</Badge>
                    </div>
                  </li>
                ))}
                {!elevators.data?.length && <li><Empty icon="elevator">Chưa có hồ sơ thang máy</Empty></li>}
              </ul>
            </Card>
          )}

          {can(p, "projects", "VIEW") && !!projects.data?.length && (
            <Card>
              <CardHeader title="Công trình" />
              <ul className="divide-y divide-line">
                {projects.data.map((pr) => (
                  <li key={pr.id} className="px-5 py-3"><CellLink href={`/cong-trinh/${pr.id}`} sub={pr.code}>{pr.name}</CellLink></li>
                ))}
              </ul>
            </Card>
          )}

          <p className="text-[12px] text-muted px-1">Tạo lúc {formatDate(c.created_at)} · Cập nhật {formatDateTime(c.updated_at)}</p>
        </div>
      </div>
    </div>
  );
}
