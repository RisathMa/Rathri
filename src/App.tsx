/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { PauseModal, SummaryModal } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { RathriEngine } from './game/engine';
import { loadSave } from './game/rules';
import type {
  GamePhase,
  HudSnapshot,
  MissionId,
  RunSummary,
  SaveData,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RathriEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSave = loadSave();
    setSave(initialSave);

    const engine = new RathriEngine(
      container,
      {
        onHudUpdate: (snap) => setHud(snap),
        onRunComplete: (sum, updatedSave) => {
          setSummary(sum);
          setSave(updatedSave);
        },
        onSaveChange: (updatedSave) => setSave(updatedSave),
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
      },
      initialSave
    );
    engineRef.current = engine;

    // Support ?autostart=1 and optional ?mission=N for quick launch
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const mParam = Number(params.get('mission') || '1');
      const mId = (mParam >= 1 && mParam <= 6 ? mParam : 1) as MissionId;
      engine.startMission(mId, false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartMission = (id: MissionId) => {
    setSummary(null);
    engineRef.current?.startMission(id);
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090706]">
      {/* Isolated WebGL canvas container — never torn down by React HUD updates */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleOverlay
          save={save}
          onStartMission={handleStartMission}
          onToggleHardMode={() => engineRef.current?.toggleHardMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {phase === 'playing' && hud && (
        <>
          <HudOverlay
            hud={hud}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onPause={() => engineRef.current?.pause()}
            onJump={() => engineRef.current?.triggerJump()}
            onToggleRun={() => engineRef.current?.toggleRun()}
            onHit={() => engineRef.current?.triggerHit()}
          />
          <MobileControls
            missionId={hud.missionId}
            lampOn={hud.lampOn}
            runToggleOn={hud.runToggleOn}
            hitFreezeSeconds={hud.hitFreezeSeconds}
            hitCount={hud.hitCount}
            onInput={(patch) => engineRef.current?.setMobileInput(patch)}
            onToggleLamp={() => engineRef.current?.toggleLamp()}
            onInteract={() => engineRef.current?.triggerInteract()}
            onJump={() => engineRef.current?.triggerJump()}
            onToggleRun={() => engineRef.current?.toggleRun()}
            onHit={() => engineRef.current?.triggerHit()}
          />
        </>
      )}

      {phase === 'paused' && hud && (
        <PauseModal
          missionId={hud.missionId}
          save={save}
          onResume={() => engineRef.current?.resume()}
          onRestart={() => engineRef.current?.restartMission()}
          onTitle={() => engineRef.current?.returnToTitle()}
          onJumpMission={handleStartMission}
          onSetQuality={(q) => engineRef.current?.setQuality(q)}
          onToggleHardMode={() => engineRef.current?.toggleHardMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {(phase === 'complete' || phase === 'gameover') && summary && (
        <SummaryModal
          summary={summary}
          onRetry={() => handleStartMission(summary.missionId)}
          onNextMission={() => handleStartMission(Math.min(6, summary.missionId + 1) as MissionId)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
