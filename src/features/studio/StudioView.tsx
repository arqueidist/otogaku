import React, { useState } from 'react';
import { AudioWaveform, Sliders } from 'lucide-react';
import { JamSandbox } from './JamSandbox';
import { LocalTranscriber } from './LocalTranscriber';
import { audioEngine } from '../../audio/engine';

export interface StudioViewProps {
  onOpenCodex: (codexId: string) => void;
}

export const StudioView: React.FC<StudioViewProps> = ({ onOpenCodex }) => {
  const [subTab, setSubTab] = useState<'jam' | 'transcriber'>('jam');

  const switchSubTab = (next: 'jam' | 'transcriber') => {
    audioEngine.stopLoop();
    setSubTab(next);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E3E7F0] bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => switchSubTab('jam')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
            subTab === 'jam'
              ? 'bg-[#141923] text-white shadow-xs'
              : 'text-[#5A6475] hover:bg-[#F5F6FA]'
          }`}
        >
          <Sliders className="h-4 w-4 text-[#F472B6]" />
          自由实验台
        </button>
        <button
          type="button"
          onClick={() => switchSubTab('transcriber')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
            subTab === 'transcriber'
              ? 'bg-[#141923] text-white shadow-xs'
              : 'text-[#5A6475] hover:bg-[#F5F6FA]'
          }`}
        >
          <AudioWaveform className="h-4 w-4 text-[#60A5FA]" />
          本地音频扒谱台
        </button>
      </div>

      {subTab === 'jam' ? <JamSandbox onOpenCodex={onOpenCodex} /> : <LocalTranscriber />}
    </div>
  );
};
