import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList, Stepper } from "@/components/ui/misc";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { updateOpportunity } from "@/features/sales/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { CONTRACT_STATUS, OPPORTUNITY_STAGES, QUOTATION_STATUS, stageLabel } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatVnd, toVnInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Cơ hội kinh doanh" };

export default async function OpportunityPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requirePermission("sales");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: o } = await supabase
    .from("opportunities")
    .select("*, customer:customers(id, name, code, phone), owner:profiles!opportunities_owner_id_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!o) notFound();

  const [quotes, contracts] = await Promise.all([
    supabase.from("quotations").select("id, code, title, status, total").eq("opportunity_id", id).is("deleted_at", null).order("created_at"),
    supabase.from("contracts").select("id, code, title, status, value").eq("opportunity_id", id).is("deleted_at", null).order("created_at"),
  ]);

  const steps = OPPORTUNITY_STAGES.filter((s) => s.step);
  const current = o.stage === "lost" ? -1 : steps.findIndex((s) => s.value === o.stage);
  const editable = can(p, "sales", "UPDATE") && o.stage !== "handed_over";

  return (
    <div className="space-y-4">
      <BackLink href="/kinh-doanh/pipeline">Pipeline</BackLink>
      <div className="bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="tnum text-[12px] text-muted">{o.code}</span>
              {o.stage === "lost" && <Badge tone="danger">Thất bại</Badge>}
            </div>
            <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{o.title}</h1>
            <p className="text-muted mt-1">
              <Link href={`/khach-hang/${o.customer?.id}`} className="font-medium text-ink hover:underline">{o.customer?.name}</Link>
              {" · "}<span className="tnum">{o.customer?.phone}</span> · Phụ trách: {o.owner?.full_name}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {can(p, "sales", "CREATE") && (
              <>
                <Link href={`/kinh-doanh/bao-gia/moi?customer=${o.customer_id}&opportunity=${id}`} className={buttonClass("secondary")}><Icon name="request_quote" className="text-[18px]" />Tạo báo giá</Link>
                <Link href={`/kinh-doanh/hop-dong/moi?customer=${o.customer_id}&opportunity=${id}`} className={buttonClass("secondary")}><Icon name="contract" className="text-[18px]" />Tạo hợp đồng</Link>
              </>
            )}
            {can(p, "sales", "DELETE") && <SoftDeleteForm table="opportunities" id={id} redirectTo="/kinh-doanh/pipeline" />}
          </div>
        </div>
        {o.stage !== "lost" && <Stepper steps={steps.map((s) => s.label)} current={current} />}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader title={editable ? "Cập nhật cơ hội" : "Thông tin cơ hội"} />
          <div className="p-5">
            {editable ? (
              <ActionForm action={updateOpportunity} className="space-y-4">
                <input type="hidden" name="id" value={id} />
                <FormGrid>
                  <TextField name="title" label="Tên cơ hội" required defaultValue={o.title} className="md:col-span-2" />
                  <SelectField name="stage" label="Bước hiện tại" defaultValue={sp.lost ? "lost" : o.stage}
                    options={OPPORTUNITY_STAGES.filter((s) => s.value !== "handed_over").map((s) => ({ value: s.value, label: `${s.step ? `${s.step}. ` : ""}${s.label}` }))}
                    hint="Bước 8 (chuyển triển khai) thực hiện từ hợp đồng đã ký." />
                  <TextField name="expected_value" label="Giá trị dự kiến (đ)" inputMode="numeric" defaultValue={String(o.expected_value)} />
                  <TextField name="elevator_count" label="Số thang" type="number" min={0} defaultValue={o.elevator_count} />
                  <TextField name="next_action_at" label="Hẹn bước tiếp theo" type="datetime-local" defaultValue={toVnInput(o.next_action_at)} />
                  <TextAreaField name="next_action_note" label="Việc cần làm tiếp" rows={2} defaultValue={o.next_action_note ?? ""} />
                  <TextAreaField name="lost_reason" label="Lý do thất bại" rows={2} defaultValue={o.lost_reason ?? ""} hint="Bắt buộc khi chọn Thất bại" autoFocus={!!sp.lost} />
                </FormGrid>
                <SubmitButton icon="save">Lưu</SubmitButton>
              </ActionForm>
            ) : (
              <InfoList items={[
                { label: "Bước", value: stageLabel(o.stage) },
                { label: "Giá trị dự kiến", value: formatVnd(o.expected_value) },
                { label: "Số thang", value: o.elevator_count },
                { label: "Hẹn tiếp theo", value: formatDateTime(o.next_action_at) },
                { label: "Việc cần làm", value: o.next_action_note },
                { label: "Lý do thất bại", value: o.lost_reason },
              ]} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Báo giá & hợp đồng" />
          <Table>
            <THead><Th>Chứng từ</Th><Th className="text-right">Giá trị</Th></THead>
            <tbody>
              {(quotes.data ?? []).map((q) => (
                <Tr key={q.id}>
                  <Td><CellLink href={`/kinh-doanh/bao-gia/${q.id}`} sub={<Badge tone={QUOTATION_STATUS[q.status].tone}>{QUOTATION_STATUS[q.status].label}</Badge>}>{q.code}</CellLink></Td>
                  <Td className="text-right tnum">{formatVnd(q.total)}</Td>
                </Tr>
              ))}
              {(contracts.data ?? []).map((c) => (
                <Tr key={c.id}>
                  <Td><CellLink href={`/kinh-doanh/hop-dong/${c.id}`} sub={<Badge tone={CONTRACT_STATUS[c.status].tone}>{CONTRACT_STATUS[c.status].label}</Badge>}>{c.code}</CellLink></Td>
                  <Td className="text-right tnum">{formatVnd(c.value)}</Td>
                </Tr>
              ))}
              {!quotes.data?.length && !contracts.data?.length && <EmptyRow colSpan={2} />}
            </tbody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
