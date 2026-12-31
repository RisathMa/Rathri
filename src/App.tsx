/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { PauseModal, SummaryModal, type TouchControlsMode } from './components/Modals';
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

function detectAutoTouch(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const narrow = window.innerWidth < 768;
  return coarse || narrow;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RathriEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [autoTouch, setAutoTouch] = useState<boolean>(() => detectAutoTouch());
  const [touchControlsMode, setTouchControlsMode] = useState<TouchControlsMode>('auto');

  const showTouchControls =
    touchControlsMode === 'on' || (touchControlsMode === 'auto' && autoTouch);

  useEffect(() => {
    const updateTouch = () => setAutoTouch(detectAutoTouch());
    window.addEventListener('resize', updateTouch);
    window.addEventListener('orientationchange', updateTouch);
    return () => {
      window.removeEventListener('resize', updateTouch);
      window.removeEventListener('orientationchange', updateTouch);
    };
  }, []);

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

  const handleCycleTouchControls = () => {
    setTouchControlsMode((prev) => (prev === 'auto' ? 'on' : prev === 'on' ? 'off' : 'auto'));
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#090706]">
      {/* Isolated WebGL canvas container — never torn down by React HUD updates */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleOverlay
          save={save}
          language={save.language}
          touchMode={showTouchControls}
          onStartMission={handleStartMission}
          onUnlockAllMissions={() => engineRef.current?.unlockAllMissions()}
          onLockMissions={() => engineRef.current?.lockMissions()}
          onChangeLanguage={(lang) => engineRef.current?.setLanguage(lang)}
          onToggleHardMode={() => engineRef.current?.toggleHardMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {phase === 'playing' && hud && (
        <>
          <HudOverlay
            hud={hud}
            language={save.language}
            touchMode={showTouchControls}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onPause={() => engineRef.current?.pause()}
            onJump={() => engineRef.current?.triggerJump()}
            onToggleRun={() => engineRef.current?.toggleRun()}
            onHit={() => engineRef.current?.triggerHit()}
          />
          <MobileControls
            visible={showTouchControls}
            language={save.language}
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
          language={save.language}
          touchControlsMode={touchControlsMode}
          onCycleTouchControls={handleCycleTouchControls}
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
          language={save.language}
          onRetry={() => handleStartMission(summary.missionId)}
          onNextMission={() => handleStartMission(Math.min(6, summary.missionId + 1) as MissionId)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
