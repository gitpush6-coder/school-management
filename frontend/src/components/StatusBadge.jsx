const VARIANT_CLASSES = {
  green: 'bg-[#E8F3EC] text-[#1B4332] border-[#2D6A4F]/25',
  gold: 'bg-[#FEF7E6] text-[#855B10] border-[#B4832E]/35',
  blue: 'bg-sky-50 text-sky-800 border-sky-200',
  slate: 'bg-[#F2EFE9] text-[#252525] border-[#E5E0D5]',
  amber: 'bg-[#FEF7E6] text-[#855B10] border-[#B4832E]/35',
  emerald: 'bg-[#E8F3EC] text-[#1B4332] border-[#2D6A4F]/25',
};

export default function StatusBadge({ children, variant = 'slate' }) {
  const classes = VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      {children}
    </span>
  );
}
