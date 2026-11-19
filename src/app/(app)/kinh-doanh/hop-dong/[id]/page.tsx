import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, FormGrid, SubmitButton, TextField } from "@/components/ui/form";
import { BackLink, InfoList } from "@/components/ui/misc";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import {
  addPaymentTerm, approveContract, contractTransition, deletePaymentTerm, handoverContract, updateContract,
} from "@/features/sales/actions";
import { ApprovalPanel } from "@/features/sales/approval-panel";
import { ContractFields } from "@/features/sales/contract-fields";
import { TransitionButton } from "@/features/sales/transition-button";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { CONTRACT_STATUS, CONTRACT_TYPE, DEBT_STATUS } from "@/lib/labels";
import { createReceivableFromTerm } from "@/features/finance/actions";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Hợp đồng" };

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("sales");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("contracts")
    .select("*, customer:customers(id, name, code), quotation:quotations(id, code), opportunity:opportunities(id, code, title), owner:profiles!contracts_owner_id_fkey(full_name), approver:profiles!contracts_approved_by_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!c) notFound();

  const [{ data: terms }, { data: projects }, { data: elevators }, { data: receivables }, { data: maint }] = await Promise.all([
    supabase.from("contract_payment_terms").select("*").eq("contract_id", id).order("seq"),
    supabase.from("projects").select("id, code, name").eq("contract_id", id).is("deleted_at", null),
    supabase.from("elevators").select("id, code, brand, model").eq("maintenance_contract_id", id).is("deleted_at", null),
    can(p, "finance", "VIEW")
      ? supabase.from("receivables").select("id, payment_term_id, status, amount, paid_amount").eq("contract_id", id).is("deleted_at", null)
      : Promise.resolve({ data: [] as { id: string; payment_term_id: string | null; status: "unpaid" | "partial" | "paid" | "cancelled"; amount: number; paid_amount: number }[] }),
    c.contract_type === "maintenance" && can(p, "maintenance", "VIEW")
      ? supabase.from("work_orders").select("status, planned_date").eq("contract_id", id).eq("type", "maintenance").is("deleted_at", null)
      : Promise.resolve({ data: [] as { status: string; planned_date: string }[] }),
  ]);
  const recvOf = (termId: string) => receivables?.find((r) => r.payment_term_id === termId);
  const showRecv = can(p, "finance", "VIEW") && ["approved", "active", "completed"].includes(c.status);

  const st = CONTRACT_STATUS[c.status];
  const canUpdate = can(p, "sales", "UPDATE");
  const canDelete = can(p, "sales", "DELETE");
  const canEdit = canUpdate && (c.status === "draft" || c.status === "rejected");
  const termSum = (terms ?? []).reduce((s, t) => s + Number(t.amount), 0);
  const diff = Number(c.value) - termSum;

  return (
    <div className="space-y-4">
      <BackLink href="/kinh-doanh/hop-dong">Danh sách hợp đồng</BackLink>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{c.code}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
            <Badge tone="neutral">HĐ {CONTRACT_TYPE[c.contract_type].toLowerCase()}</Badge>
            {c.handed_over_at && <Badge tone="success">Đã chuyển triển khai</Badge>}
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{c.title}</h1>
          <p className="text-muted mt-1">
            <Link href={`/khach-hang/${c.customer?.id}`} className="font-medium text-ink hover:underline">{c.customer?.name}</Link>
            {" · "}Phụ trách: {c.owner?.full_name} · Giá trị <strong className="tnum text-ink">{formatVnd(c.value)}</strong>
          </p>
        </div>
        {(canUpdate || canDelete) && (
          <div className="flex flex-wrap gap-2">
            {canUpdate && canEdit && <TransitionButton action={contractTransition} id={id} status="pending_approval" label="Gửi duyệt" variant="primary" icon="send"
              confirm="Gửi hợp đồng cho Giám đốc duyệt? Sau khi gửi sẽ không sửa được giá trị và đợt thanh toán." />}
            {canUpdate && c.status === "pending_approval" && <TransitionButton action={contractTransition} id={id} status="draft" label="Rút lại để sửa" icon="undo" />}
            {canUpdate && c.status === "active" && !c.handed_over_at && (
              <ActionForm action={handoverContract}>
                <input type="hidden" name="id" value={id} />
                <ConfirmButton icon="engineering" confirm={c.contract_type === "installation"
                  ? "Chuyển sang bộ phận kỹ thuật? Hệ thống sẽ tạo công trình từ hợp đồng này."
                  : "Xác nhận chuyển hợp đồng sang bộ phận triển khai?"}>Chuyển triển khai</ConfirmButton>
              </ActionForm>
            )}
            {canUpdate && c.status === "active" && <TransitionButton action={contractTransition} id={id} status="completed" label="Hoàn thành" icon="task_alt" confirm="Đánh dấu hợp đồng đã hoàn thành?" />}
            {canUpdate && ["draft", "rejected", "approved"].includes(c.status) && (
              <TransitionButton action={contractTransition} id={id} status="cancelled" label="Hủy" variant="ghost" icon="block" confirm="Hủy hợp đồng này?" />
            )}
            {canDelete && <SoftDeleteForm table="contracts" id={id} redirectTo="/kinh-doanh/hop-dong" />}
          </div>
        )}
      </div>

      {c.status === "pending_approval" && can(p, "sales", "APPROVE") && <ApprovalPanel id={id} action={approveContract} what="hợp đồng" />}
      {c.approved_at && (
        <div className={`rounded-lg border px-4 py-3 text-[13px] ${c.status === "rejected" ? "bg-danger/8 border-danger/20 text-danger-ink" : "bg-success/8 border-success/20 text-success-ink"}`}>
          <strong>{c.status === "rejected" ? "Bị từ chối" : "Đã duyệt"}</strong> bởi {c.approver?.full_name} lúc <span className="tnum">{formatDateTime(c.approved_at)}</span>
          {c.approval_note && <> · “{c.approval_note}”</>}
        </div>
      )}

      {c.status === "approved" && canUpdate && (
        <Card className="border-l-[3px] border-l-gold">
          <CardHeader title="Ký hợp đồng" description="Hợp đồng đã được duyệt. Nhập ngày ký để kích hoạt." />
          <ActionForm action={contractTransition} className="p-5 flex flex-col md:flex-row md:items-end gap-3">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value="active" />
            <TextField name="signed_date" label="Ngày ký" type="date" required defaultValue={vnToday()} className="md:w-56" />
            <SubmitButton icon="draw">Xác nhận đã ký</SubmitButton>
          </ActionForm>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Đợt thanh toán" description="Đến kỳ thanh toán (trước hạn 7 ngày), hệ thống tự tạo khoản phải thu cho Kế toán." />
            <Table>
              <THead><Th>Đợt</Th><Th>Nội dung</Th><Th className="text-right">Tỷ lệ</Th><Th>Đến hạn</Th><Th className="text-right">Số tiền</Th>{(canEdit || showRecv) && <Th>{showRecv ? "Khoản thu" : ""}</Th>}</THead>
              <tbody>
                {(terms ?? []).map((t) => (
                  <Tr key={t.id}>
                    <Td className="tnum">{t.seq}</Td>
                    <Td>{t.name}{t.condition_note && <div className="text-[12px] text-muted">{t.condition_note}</div>}</Td>
                    <Td className="text-right tnum">{t.percent != null ? `${Number(t.percent)}%` : "—"}</Td>
                    <Td className="tnum">{formatDate(t.due_date)}</Td>
                    <Td className="text-right tnum font-medium">{formatVnd(t.amount)}</Td>
                    {showRecv && (() => {
                      const r = recvOf(t.id);
                      if (r) return (
                        <Td><Link href={`/cong-no/phai-thu/${r.id}`} className="hover:underline"><Badge tone={DEBT_STATUS[r.status].tone}>{DEBT_STATUS[r.status].label}</Badge></Link></Td>
                      );
                      return (
                        <Td>
                          {c.status === "active" && can(p, "finance", "CREATE") ? (
                            <ActionForm action={createReceivableFromTerm}>
                              <input type="hidden" name="term_id" value={t.id} /><input type="hidden" name="contract_id" value={id} />
                              <SubmitButton size="sm" variant="secondary" icon="add">Tạo khoản thu ngay</SubmitButton>
                            </ActionForm>
                          ) : <span className="text-[12px] text-muted">{c.status === "active" ? "Chưa đến kỳ" : "—"}</span>}
                        </Td>
                      );
                    })()}
                    {canEdit && (
                      <Td className="text-right">
                        <ActionForm action={deletePaymentTerm}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="contract_id" value={id} />
                          <ConfirmButton variant="ghost" size="sm" icon="delete" confirm="Xóa đợt thanh toán này?" aria-label="Xóa" />
                        </ActionForm>
                      </Td>
                    )}
                  </Tr>
                ))}
                {!terms?.length && <EmptyRow colSpan={canEdit || showRecv ? 6 : 5}>Chưa có đợt thanh toán</EmptyRow>}
              </tbody>
              <tfoot className="border-t border-line">
                <tr>
                  <td colSpan={4} className="px-4 py-2 text-right font-semibold">Tổng các đợt</td>
                  <td className="px-4 py-2 text-right tnum font-bold">{formatVnd(termSum)}</td>
                  {(canEdit || showRecv) && <td />}
                </tr>
                {diff !== 0 && (
                  <tr>
                    <td colSpan={canEdit || showRecv ? 6 : 5} className="px-4 pb-2 text-right text-[12px] text-warning-ink">
                      Còn chênh {formatVnd(diff)} so với giá trị hợp đồng
                    </td>
                  </tr>
                )}
              </tfoot>
            </Table>
            {canEdit && (
              <ActionForm action={addPaymentTerm} resetOnSuccess className="p-4 border-t border-line bg-surface-low/50">
                <input type="hidden" name="contract_id" value={id} />
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end">
                  <TextField name="name" label="Nội dung đợt" required placeholder="Tạm ứng 30%" className="col-span-2 md:col-span-4" />
                  <TextField name="percent" label="Tỷ lệ %" inputMode="decimal" className="md:col-span-1" />
                  <TextField name="amount" label="Số tiền (đ)" required inputMode="numeric" defaultValue={diff > 0 ? String(diff) : ""} className="md:col-span-3" />
                  <TextField name="due_date" label="Đến hạn" type="date" className="md:col-span-2" />
                  <div className="md:col-span-2"><SubmitButton icon="add" className="w-full">Thêm</SubmitButton></div>
                  <TextField name="condition_note" label="Điều kiện thanh toán" placeholder="Sau khi nghiệm thu, bàn giao…" className="col-span-2 md:col-span-12" />
                </div>
              </ActionForm>
            )}
          </Card>

          {canEdit && (
            <Card>
              <CardHeader title="Sửa thông tin hợp đồng" />
              <ActionForm action={updateContract} className="p-5 space-y-4">
                <input type="hidden" name="id" value={id} />
                <FormGrid><ContractFields d={c} /></FormGrid>
                <SubmitButton size="sm" icon="save">Lưu</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Thông tin" />
            <div className="p-5">
              <InfoList cols={1} items={[
                { label: "Theo báo giá", value: c.quotation && <Link className="hover:underline" href={`/kinh-doanh/bao-gia/${c.quotation.id}`}>{c.quotation.code}</Link> },
                { label: "Cơ hội", value: c.opportunity && <Link className="hover:underline" href={`/kinh-doanh/co-hoi/${c.opportunity.id}`}>{c.opportunity.code} · {c.opportunity.title}</Link> },
                { label: "VAT", value: `${Number(c.vat_rate)}%` },
                { label: "Ngày ký", value: formatDate(c.signed_date) },
                { label: "Hiệu lực", value: `${formatDate(c.start_date)} → ${formatDate(c.end_date)}` },
                ...(c.contract_type === "maintenance" ? [
                  { label: "Chu kỳ bảo trì", value: c.maintenance_interval_months ? `${c.maintenance_interval_months} tháng/lần` : "—" },
                  ...(maint?.length ? [{ label: "Số lần bảo trì thực tế", value: (
                    <Link className="hover:underline" href="/bao-tri/lich?type=maintenance">
                      {maint.filter((m) => m.status === "approved").length}/{maint.length} lần đã nghiệm thu
                      {maint.some((m) => m.planned_date < vnToday() && ["new", "assigned", "in_progress"].includes(m.status)) && <span className="text-danger-ink"> · có lịch quá hạn</span>}
                    </Link>
                  ) }] : []),
                ] : []),
                { label: "Chuyển triển khai", value: formatDateTime(c.handed_over_at) },
                { label: "Ghi chú", value: c.note && <span className="whitespace-pre-line">{c.note}</span> },
              ]} />
            </div>
          </Card>
          {!!projects?.length && (
            <Card>
              <CardHeader title="Công trình triển khai" />
              <ul className="divide-y divide-line">
                {projects.map((pr) => <li key={pr.id} className="px-5 py-3"><CellLink href={`/cong-trinh/${pr.id}`} sub={pr.code}>{pr.name}</CellLink></li>)}
              </ul>
            </Card>
          )}
          {!!elevators?.length && (
            <Card>
              <CardHeader title="Thang máy thuộc hợp đồng" />
              <ul className="divide-y divide-line">
                {elevators.map((e) => <li key={e.id} className="px-5 py-3"><CellLink href={`/thang-may/${e.id}`} sub={[e.brand, e.model].filter(Boolean).join(" ")}>{e.code}</CellLink></li>)}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
