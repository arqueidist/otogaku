import React from 'react';
import { BookOpen, Lightbulb } from 'lucide-react';

export interface AhaCardProps {
  title?: string;
  summary: string;
  jpopTip?: string;
  codexId?: string;
  onOpenCodex?: (codexId: string) => void;
  className?: string;
}

export const AhaCard: React.FC<AhaCardProps> = ({
  title = '刚刚这是啥？',
  summary,
  jpopTip,
  codexId,
  onOpenCodex,
  className = '',
}) => {
  return (
    <div
      className={`rounded-2xl border border-[#F3D9A4] bg-[#FFFBEB] p-3.5 text-sm text-[#141923] shadow-xs ${className}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#9A5B06]">
          <Lightbulb className="h-4 w-4 text-[#D98A16]" />
          <span>{title}</span>
        </div>
        {codexId && onOpenCodex && (
          <button
            type="button"
            onClick={() => onOpenCodex(codexId)}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#9A5B06] ring-1 ring-[#F3D9A4] hover:bg-[#FEF3C7]"
          >
            <BookOpen className="h-3 w-3" />
            看完整图鉴
          </button>
        )}
      </div>
      <p className="leading-relaxed text-[#2D3648]">{summary}</p>
      {jpopTip && (
        <p className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs leading-relaxed text-[#5A6475]">
          <span className="font-semibold text-[#E63973]">日系听感：</span>
          {jpopTip}
        </p>
      )}
    </div>
  );
};
