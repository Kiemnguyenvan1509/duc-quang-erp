/** Khung trang đăng nhập / quên mật khẩu / đặt lại mật khẩu. */
export function AuthShell({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen grid lg:grid-cols-2">
      <section className="hidden lg:flex flex-col justify-between bg-charcoal text-white p-12">
        <div className="flex items-center gap-3">
          <span className="grid place-items-center size-10 rounded bg-gold text-charcoal font-bold">ĐQ</span>
          <div>
            <div className="font-bold uppercase tracking-tight">Đức Quang Elevator</div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-nav-muted">Enterprise System</div>
          </div>
        </div>
        <div>
          <h1 className="text-[36px] leading-[44px] font-bold tracking-[-0.02em]">
            Hệ thống quản lý <span className="text-gold">dịch vụ thang máy</span>
          </h1>
          <p className="mt-4 text-nav-muted max-w-md">
            Khách hàng, kinh doanh, hồ sơ thang máy, bảo trì, công nợ và kho vật tư trên một nền tảng.
          </p>
        </div>
        <p className="text-[12px] text-nav-muted">© Đức Quang Elevator</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h2 className="text-[28px] leading-9 font-semibold tracking-[-0.015em] text-charcoal">{title}</h2>
          <p className="text-muted mt-1 mb-8">{description}</p>
          {children}
        </div>
      </section>
    </main>
  );
}

/** Thông báo nhỏ trên form xác thực. */
const NOTICE_TONE = {
  danger: "text-danger-ink bg-danger/8 border-danger/20",
  warning: "text-warning-ink bg-warning/10 border-warning/30",
  success: "text-success-ink bg-success/8 border-success/20",
} as const;

export function AuthNotice({ tone, children }: { tone: keyof typeof NOTICE_TONE; children: React.ReactNode }) {
  return (
    <p role={tone === "danger" ? "alert" : "status"} className={`mb-4 text-[13px] border rounded px-3 py-2 ${NOTICE_TONE[tone]}`}>
      {children}
    </p>
  );
}
