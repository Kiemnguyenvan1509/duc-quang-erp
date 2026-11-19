import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { getStaff, staffOptions } from "@/features/common";
import { createCustomer } from "@/features/customers/actions";
import { CustomerForm } from "@/features/customers/customer-form";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";

export const metadata: Metadata = { title: "Thêm khách hàng" };

export default async function NewCustomerPage() {
  const user = await requirePermission("customers", "CREATE");
  // Người có quyền giao khách được chọn Sale phụ trách ngay khi tạo
  const ownerOptions = can(user.permissions, "customers", "ASSIGN")
    ? staffOptions(await getStaff(["SALES", "SALES_MANAGER"]))
    : undefined;

  return (
    <div className="space-y-4 max-w-4xl">
      <BackLink href="/khach-hang">Danh sách khách hàng</BackLink>
      <PageHeader title="Thêm khách hàng" description="Hệ thống tự kiểm tra trùng số điện thoại." />
      <Card className="p-6">
        <CustomerForm action={createCustomer} ownerOptions={ownerOptions} cancelHref="/khach-hang" />
      </Card>
    </div>
  );
}
