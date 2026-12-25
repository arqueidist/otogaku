import React, { useState } from 'react';
import { AudioWaveform, Gauge, Sliders } from 'lucide-react';
import { JamSandbox } from './JamSandbox';
import { LocalTranscriber } from './LocalTranscriber';
import { ProgressiveMetronome } from './ProgressiveMetronome';
import { audioEngine } from '../../audio/engine';
import { StudioSubTab } from '../../utils/hashRoute';

export interface StudioViewProps {
  subTab?: StudioSubTab;
  onSubTabChange?: (next: StudioSubTab) => void;
  onOpenCodex: (codexId: string) => void;
}

export const StudioView: React.FC<StudioViewProps> = ({
  subTab: controlledSubTab,
  onSubTabChange,
  onOpenCodex,
}) => {
  const [localSubTab, setLocalSubTab] = useState<StudioSubTab>(controlledSubTab ?? 'jam');
  const activeSubTab = controlledSubTab ?? localSubTab;

  const switchSubTab = (next: StudioSubTab) => {
    audioEngine.stopLoop();
    if (onSubTabChange) {
      onSubTabChange(next);
    } else {
      setLocalSubTab(next);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#E3E7F0] bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          aria-pressed={activeSubTab === 'jam'}
          onClick={() => switchSubTab('jam')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
            activeSubTab === 'jam'
              ? 'bg-[#141923] text-white shadow-xs'
              : 'text-[#5A6475] hover:bg-[#F5F6FA]'
          }`}
        >
          <Sliders className="h-4 w-4 shrink-0 text-[#F472B6]" aria-hidden="true" />
          <span className="truncate">自由实验台</span>
        </button>
        <button
          type="button"
          aria-pressed={activeSubTab === 'metronome'}
          onClick={() => switchSubTab('metronome')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
            activeSubTab === 'metronome'
              ? 'bg-[#141923] text-white shadow-xs'
              : 'text-[#5A6475] hover:bg-[#F5F6FA]'
          }`}
        >
          <Gauge className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
          <span className="truncate">10分钟渐进节拍器</span>
        </button>
        <button
          type="button"
          aria-pressed={activeSubTab === 'transcriber'}
          onClick={() => switchSubTab('transcriber')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
            activeSubTab === 'transcriber'
              ? 'bg-[#141923] text-white shadow-xs'
              : 'text-[#5A6475] hover:bg-[#F5F6FA]'
          }`}
        >
          <AudioWaveform className="h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
          <span className="truncate">本地音频扒谱台</span>
        </button>
      </div>

      {activeSubTab === 'jam' && <JamSandbox onOpenCodex={onOpenCodex} />}
      {activeSubTab === 'metronome' && <ProgressiveMetronome onOpenCodex={onOpenCodex} />}
      {activeSubTab === 'transcriber' && <LocalTranscriber />}
    </div>
  );
};
