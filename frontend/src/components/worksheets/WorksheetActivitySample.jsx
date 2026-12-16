import { LOCALIZED_TEXT } from './worksheetConfig';

function ColoringSample({ labels }) {
  return (
    <div className="grid grid-cols-2 gap-6 pt-2">
      {/* Circle / Sun */}
      <div className="border border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center gap-3">
        <svg viewBox="0 0 120 120" className="w-28 h-28 stroke-slate-900 fill-none" strokeWidth="2.5">
          <circle cx="60" cy="60" r="38" />
        </svg>
        <span className="text-sm font-medium text-slate-800">{labels[0]}</span>
      </div>

      {/* Star */}
      <div className="border border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center gap-3">
        <svg viewBox="0 0 120 120" className="w-28 h-28 stroke-slate-900 fill-none" strokeWidth="2.5" strokeLinejoin="round">
          <polygon points="60,14 73,44 106,47 81,69 88,101 60,84 32,101 39,69 14,47 47,44" />
        </svg>
        <span className="text-sm font-medium text-slate-800">{labels[1]}</span>
      </div>

      {/* House */}
      <div className="border border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center gap-3">
        <svg viewBox="0 0 120 120" className="w-28 h-28 stroke-slate-900 fill-none" strokeWidth="2.5" strokeLinejoin="round">
          <polygon points="60,18 18,54 102,54" />
          <rect x="28" y="54" width="64" height="48" />
          <rect x="50" y="72" width="20" height="30" />
        </svg>
        <span className="text-sm font-medium text-slate-800">{labels[2]}</span>
      </div>

      {/* Leaf */}
      <div className="border border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center gap-3">
        <svg viewBox="0 0 120 120" className="w-28 h-28 stroke-slate-900 fill-none" strokeWidth="2.5" strokeLinecap="round">
          <path d="M28 92 C28 48, 58 24, 94 24 C94 60, 70 92, 28 92 Z" />
          <path d="M28 92 L78 40" />
        </svg>
        <span className="text-sm font-medium text-slate-800">{labels[3]}</span>
      </div>
    </div>
  );
}

function MatchingSample({ leftItems, rightItems }) {
  return (
    <div className="pt-4 space-y-6">
      {leftItems.map((leftText, index) => (
        <div
          key={leftText}
          className="flex items-center justify-between gap-6"
        >
          <div className="flex items-center justify-between w-40 sm:w-48 border border-slate-300 rounded-lg px-4 py-3">
            <span className="text-sm font-medium text-slate-900">{leftText}</span>
            <span className="w-2.5 h-2.5 rounded-full border-2 border-slate-800 bg-white shrink-0" />
          </div>

          <div className="flex-1 border-b border-dashed border-slate-200" aria-hidden="true" />

          <div className="flex items-center justify-between w-40 sm:w-48 border border-slate-300 rounded-lg px-4 py-3">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-slate-800 bg-white shrink-0" />
            <span className="text-sm font-medium text-slate-900">{rightItems[index]}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function TracingSample({ prompt }) {
  return (
    <div className="pt-2 space-y-6">
      <p className="text-sm font-medium text-slate-800">{prompt}</p>

      {/* Dotted SVG shape guides */}
      <div className="grid grid-cols-3 gap-4">
        <div className="border border-slate-200 rounded-lg p-3 flex items-center justify-center">
          <svg viewBox="0 0 100 80" className="w-24 h-20 stroke-slate-500 fill-none" strokeWidth="2.5" strokeDasharray="4 4">
            <circle cx="50" cy="40" r="28" />
          </svg>
        </div>
        <div className="border border-slate-200 rounded-lg p-3 flex items-center justify-center">
          <svg viewBox="0 0 100 80" className="w-24 h-20 stroke-slate-500 fill-none" strokeWidth="2.5" strokeDasharray="4 4">
            <polygon points="50,12 18,68 82,68" />
          </svg>
        </div>
        <div className="border border-slate-200 rounded-lg p-3 flex items-center justify-center">
          <svg viewBox="0 0 100 80" className="w-24 h-20 stroke-slate-500 fill-none" strokeWidth="2.5" strokeDasharray="4 4">
            <rect x="20" y="16" width="60" height="48" />
          </svg>
        </div>
      </div>

      {/* Dotted line paths + ruled writing rows */}
      <div className="space-y-5 pt-2">
        {[1, 2, 3].map((row) => (
          <div key={row} className="space-y-3">
            <svg viewBox="0 0 500 32" className="w-full h-8 stroke-slate-500 fill-none" strokeWidth="2" strokeDasharray="6 6">
              {row === 1 && <path d="M 10 16 L 490 16" />}
              {row === 2 && <path d="M 10 24 Q 40 4, 70 24 T 130 24 T 190 24 T 250 24 T 310 24 T 370 24 T 430 24 T 490 24" />}
              {row === 3 && <path d="M 10 24 L 40 6 L 70 24 L 100 6 L 130 24 L 160 6 L 190 24 L 220 6 L 250 24 L 280 6 L 310 24 L 340 6 L 370 24 L 400 6 L 430 24 L 460 6 L 490 24" />}
            </svg>
            <div className="border-b border-slate-300 h-4" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PuzzleSample({ prompt, question }) {
  const groups = [
    { id: 'circles', count: 3, shape: 'circle' },
    { id: 'triangles', count: 4, shape: 'triangle' },
    { id: 'squares', count: 2, shape: 'square' },
  ];

  return (
    <div className="pt-2 space-y-5">
      <p className="text-sm font-medium text-slate-800">{prompt}</p>

      <div className="space-y-4">
        {groups.map((group) => (
          <div
            key={group.id}
            className="border border-slate-300 rounded-lg p-4 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3 flex-wrap">
              {Array.from({ length: group.count }).map((_, idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 40 40"
                  className="w-9 h-9 stroke-slate-900 fill-none"
                  strokeWidth="2.2"
                >
                  {group.shape === 'circle' && <circle cx="20" cy="20" r="14" />}
                  {group.shape === 'triangle' && <polygon points="20,6 6,34 34,34" />}
                  {group.shape === 'square' && <rect x="7" y="7" width="26" height="26" />}
                </svg>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-slate-600">{question}</span>
              <div className="w-12 h-11 border-2 border-slate-400 rounded-md bg-slate-50/40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function WorksheetActivitySample({ worksheetType, language }) {
  const t = LOCALIZED_TEXT[language] || LOCALIZED_TEXT.en;

  switch (worksheetType) {
    case 'matching':
      return (
        <MatchingSample
          leftItems={t.matchingLeft}
          rightItems={t.matchingRight}
        />
      );
    case 'tracing':
      return <TracingSample prompt={t.tracingPrompt} />;
    case 'puzzle':
      return (
        <PuzzleSample prompt={t.puzzlePrompt} question={t.puzzleQuestion} />
      );
    case 'coloring':
    default:
      return <ColoringSample labels={t.coloringLabels} />;
  }
}
