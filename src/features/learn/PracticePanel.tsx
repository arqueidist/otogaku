import { useState } from 'react';
import type { PracticePrompt } from '../../data/courseTypes';
import { audioEngine } from '../../audio/engine';
import { TheoryLab } from './TheoryLab';

export function PracticePanel({
  prompts,
  title = '学完巩固 · 举一反三玩一玩',
}: {
  prompts: PracticePrompt[];
  title?: string;
}) {
  const [active, setActive] = useState<PracticePrompt>();

  return (
    <section
      aria-label={title}
      className="space-y-3 rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[#141923] sm:text-base">{title}</h3>
        {active && (
          <button
            type="button"
            onClick={() => {
              audioEngine.stopLoop();
              setActive(undefined);
            }}
            className="rounded-lg border border-[#E3E7F0] bg-[#F5F6FA] px-2.5 py-1 text-[11px] font-bold text-[#5A6475] hover:text-[#141923]"
          >
            收起面板
          </button>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {prompts.map((prompt) => {
          const isActive = active === prompt;
          return (
            <button
              key={prompt.label}
              type="button"
              aria-expanded={isActive}
              className={`min-h-11 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition sm:text-sm ${
                isActive
                  ? 'border-[#141923] bg-[#141923] text-white shadow-xs'
                  : 'border-[#E3E7F0] bg-[#EFF4FF] text-[#1D4ED8] hover:border-[#2563EB]'
              }`}
              onClick={() => {
                audioEngine.stopLoop();
                setActive(isActive ? undefined : prompt);
              }}
            >
              {prompt.label}
            </button>
          );
        })}
      </div>
      {active && (
        <>
          <p className="rounded-xl bg-[#F5F6FA] px-3 py-2 text-xs leading-relaxed text-[#5A6475] sm:text-sm">
            {active.hint}
          </p>
          <TheoryLab key={active.label} {...active} />
        </>
      )}
    </section>
  );
}
