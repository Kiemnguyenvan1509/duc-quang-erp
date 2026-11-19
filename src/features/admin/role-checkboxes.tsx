/** Ô chọn nhiều vai trò cho tài khoản. */
export function RoleCheckboxes({ roles, selected = [] }: { roles: { code: string; name: string; description: string | null }[]; selected?: string[] }) {
  return (
    <fieldset>
      <legend className="block text-[13px] font-medium mb-2">Vai trò<span className="text-danger ml-0.5">*</span></legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {roles.map((r) => (
          <label key={r.code} className="flex gap-2 items-start p-2 border border-line rounded cursor-pointer hover:border-gold has-[:checked]:border-gold has-[:checked]:bg-gold/8">
            <input type="checkbox" name="roles" value={r.code} defaultChecked={selected.includes(r.code)} className="accent-gold mt-0.5 size-4" />
            <span>
              <span className="font-medium">{r.name}</span>
              <span className="block text-[12px] text-muted">{r.description}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
