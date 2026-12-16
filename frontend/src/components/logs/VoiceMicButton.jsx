import { Mic, MicOff } from 'lucide-react';

export default function VoiceMicButton({
  isActive = false,
  disabled = false,
  onClick,
  fieldLabel = 'field',
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={isActive}
      aria-label={
        isActive
          ? `Stop voice input for ${fieldLabel}`
          : `Start voice input for ${fieldLabel}`
      }
      title={
        disabled
          ? 'Voice input unavailable'
          : isActive
            ? `Stop listening for ${fieldLabel}`
            : `Dictate ${fieldLabel}`
      }
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors shrink-0 ${
        isActive
          ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
          : 'border-[#E5E0D5] bg-white text-[#252525] hover:bg-[#F2EFE9]'
      } disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      {isActive ? (
        <>
          <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Stop</span>
        </>
      ) : (
        <>
          <Mic className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
          <span>Speak</span>
        </>
      )}
    </button>
  );
}
