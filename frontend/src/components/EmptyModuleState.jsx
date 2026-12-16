import StatusBadge from './StatusBadge';

export default function EmptyModuleState({
  icon: Icon,
  title,
  description,
  statusLabel = 'Not implemented yet',
  statusVariant = 'slate',
}) {
  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 sm:p-12 text-center shadow-xs">
      {Icon && (
        <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-[#E8F3EC] border border-[#2D6A4F]/20 text-[#1B4332] flex items-center justify-center">
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
      )}
      <div className="mb-3">
        <StatusBadge variant={statusVariant}>{statusLabel}</StatusBadge>
      </div>
      <h2 className="text-lg font-semibold text-[#252525]">{title}</h2>
      <p className="mt-2 text-sm text-[#647067] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      <p className="mt-4 text-xs text-[#647067]">
        This module is not implemented yet. Functionality will be added in an upcoming phase.
      </p>
    </div>
  );
}
