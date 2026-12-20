import { useState } from 'react';
import type { PracticePrompt } from '../../data/courseTypes';
import { audioEngine } from '../../audio/engine';
import { TheoryLab } from './TheoryLab';

export function PracticePanel({ prompts, title = '学完巩固 · 举一反三玩一玩' }: {
  prompts: PracticePrompt[]; title?: string;
}) {
  const [active,setActive] = useState<PracticePrompt>();
  return <section aria-label={title} className="space-y-3 rounded-3xl border border-blue-100 bg-white p-4">
    <h3 className="font-bold text-slate-900">{title}</h3>
    <div className="grid gap-2 sm:grid-cols-2">
      {prompts.map(prompt => <button key={prompt.label} type="button"
        aria-expanded={active === prompt}
        className="min-h-11 rounded-xl bg-blue-50 px-3 py-2 text-left text-sm font-bold text-blue-800 aria-expanded:bg-blue-800 aria-expanded:text-white"
        onClick={() => { audioEngine.stopLoop(); setActive(active === prompt ? undefined : prompt); }}>
        {prompt.label}
      </button>)}
    </div>
    {active && <>
      <p className="text-sm leading-6 text-slate-600">{active.hint}</p>
      <TheoryLab key={active.label} {...active}/>
    </>}
  </section>;
}
