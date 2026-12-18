import React, { useState } from 'react';
import { AppProvider } from './store/AppContext';
import { AppShell, MainTab } from './components/AppShell';
import { CodexDrawer } from './components/CodexDrawer';
import { QuestMap } from './features/quest/QuestMap';
import { LessonRunner } from './features/quest/LessonRunner';
import { CourseHub } from './features/learn/CourseHub';
import { ArcadeHub } from './features/arcade/ArcadeHub';
import { StaffTrainer } from './features/staff/StaffTrainer';
import { StudioView } from './features/studio/StudioView';
import { audioEngine } from './audio/engine';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>('quest');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexFocusId, setCodexFocusId] = useState<string | null>(null);

  const handleTabChange = (tab: MainTab) => {
    audioEngine.stopLoop();
    setActiveLessonId(null);
    setActiveTab(tab);
  };

  const openCodex = (entryId?: string) => {
    audioEngine.stopLoop();
    setCodexFocusId(entryId ?? null);
    setCodexOpen(true);
  };

  return (
    <AppProvider>
      <AppShell
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenCodex={() => openCodex()}
      >
        {activeTab === 'quest' &&
          (activeLessonId ? (
            <LessonRunner
              lessonId={activeLessonId}
              onExit={() => setActiveLessonId(null)}
              onOpenCodex={(id) => openCodex(id)}
            />
          ) : (
            <QuestMap
              onSelectLesson={(id) => setActiveLessonId(id)}
              onQuickJump={(tab) => handleTabChange(tab)}
            />
          ))}

        {activeTab === 'learn' && (
          <CourseHub
            onJumpLesson={(lessonId) => {
              audioEngine.stopLoop();
              setActiveTab('quest');
              setActiveLessonId(lessonId);
            }}
          />
        )}

        {activeTab === 'arcade' && <ArcadeHub onOpenCodex={(id) => openCodex(id)} />}

        {activeTab === 'staff' && <StaffTrainer onOpenCodex={(id) => openCodex(id)} />}

        {activeTab === 'studio' && <StudioView onOpenCodex={(id) => openCodex(id)} />}
      </AppShell>

      <CodexDrawer
        open={codexOpen}
        onClose={() => setCodexOpen(false)}
        focusEntryId={codexFocusId}
      />
    </AppProvider>
  );
};

export default App;
