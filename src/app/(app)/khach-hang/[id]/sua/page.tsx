import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { updateCustomer } from "@/features/customers/actions";
import { CustomerForm } from "@/features/customers/customer-form";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sửa khách hàng" };

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("customers", "UPDATE");
  const supabase = await createClient();
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!customer) notFound();

  return (
    <div className="space-y-4 max-w-4xl">
      <BackLink href={`/khach-hang/${id}`}>{customer.name}</BackLink>
      <PageHeader title="Sửa thông tin khách hàng" description={customer.code} />
      <Card className="p-6">
        <CustomerForm action={updateCustomer} customer={customer} cancelHref={`/khach-hang/${id}`} />
      </Card>
    </div>
  );
}
