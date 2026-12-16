export default function StatCard({ label, value = '—', helperText, icon: Icon }) {
  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 shadow-xs hover:border-[#2D6A4F]/35 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#647067] truncate">{label}</p>
          <p className="mt-2 text-2xl font-bold text-[#252525] tabular-nums tracking-tight">
            {value}
          </p>
        </div>
        {Icon && (
          <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] border border-[#2D6A4F]/15 text-[#1B4332] flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
        )}
      </div>
      {helperText && (
        <p className="mt-3 text-xs text-[#647067] leading-relaxed">
          {helperText}
        </p>
      )}
    </div>
  );
}
