import { useState } from 'react';
import { MISSIONS, formatTimer } from '../game/rules';
import type { MissionId, QualityLevel, RunSummary, SaveData } from '../game/types';

export type TouchControlsMode = 'auto' | 'on' | 'off';

interface PauseModalProps {
  missionId: MissionId;
  save: SaveData;
  touchControlsMode: TouchControlsMode;
  onCycleTouchControls: () => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onJumpMission: (id: MissionId) => void;
  onSetQuality: (q: QualityLevel) => void;
  onToggleHardMode: () => void;
  onToggleMute: () => void;
}

export function PauseModal({
  missionId,
  save,
  touchControlsMode,
  onCycleTouchControls,
  onResume,
  onRestart,
  onTitle,
  onJumpMission,
  onSetQuality,
  onToggleHardMode,
  onToggleMute,
}: PauseModalProps) {
  const [showDev, setShowDev] = useState(false);

  return (
    <div className="fixed inset-0 z-30 bg-[#080605]/80 flex items-center justify-center p-4 overflow-y-auto allow-scroll">
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto allow-scroll bg-[#120c09] border border-[#c99b4f]/40 p-5 sm:p-6 fade-in-ui">
        <div className="text-xs tracking-[0.2em] text-[#d4a964] font-display uppercase mb-1">
          Mission {missionId}
        </div>
        <h2 className="font-display text-2xl tracking-widest text-[#f5e7ce] mb-5">Paused</h2>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] font-display font-bold text-sm tracking-widest cursor-pointer transition-colors"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 border border-[#c99b4f]/35 hover:border-[#e6b45c] text-[#efe4d0] text-sm cursor-pointer transition-colors"
          >
            Restart Mission
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 border border-white/15 hover:border-white/35 text-[#cbbda4] text-sm cursor-pointer transition-colors"
          >
            Return to Title
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-[#c99b4f]/20 space-y-3 text-xs text-[#cbbda4]">
          <div className="flex items-center justify-between">
            <span>Graphics Quality</span>
            <div className="flex gap-1">
              {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSetQuality(q)}
                  className={`px-2 py-1 border capitalize cursor-pointer ${
                    save.quality === q
                      ? 'border-[#d4a964] text-[#f5e7ce] bg-[#2a1c12]'
                      : 'border-white/15 text-[#9c8c76]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span>Audio</span>
            <button type="button" onClick={onToggleMute} className="text-[#d4a964] hover:text-[#f5e7ce] cursor-pointer">
              {save.muted ? 'Muted' : 'On'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span>Hard Mode (No Radar)</span>
            <button type="button" onClick={onToggleHardMode} className="text-[#d4a964] hover:text-[#f5e7ce] cursor-pointer">
              {save.hardMode ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span>Touch Controls</span>
            <button
              type="button"
              onClick={onCycleTouchControls}
              className="text-[#d4a964] hover:text-[#f5e7ce] capitalize cursor-pointer"
            >
              {touchControlsMode}
            </button>
          </div>

          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowDev((v) => !v)}
              className="text-[#9c8c76] hover:text-[#f5e7ce] cursor-pointer"
            >
              {showDev ? 'Hide Mission Jump (Dev)' : 'Mission Jump (Dev)'}
            </button>
            {showDev && (
              <div className="mt-2 grid grid-cols-6 gap-1.5">
                {MISSIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onJumpMission(m.id)}
                    className={`py-1.5 border font-mono-num cursor-pointer ${
                      missionId === m.id
                        ? 'border-[#e6b45c] bg-[#c98836] text-[#110b06] font-semibold'
                        : 'border-[#c99b4f]/30 text-[#efe4d0] hover:border-[#e6b45c]'
                    }`}
                  >
                    M{m.id}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface SummaryModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onNextMission: () => void;
  onTitle: () => void;
}

export function SummaryModal({
  summary,
  onRetry,
  onNextMission,
  onTitle,
}: SummaryModalProps) {
  const isWin = summary.outcome === 'complete';
  const hasNext = isWin && summary.missionId < 6;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto allow-scroll"
      style={{
        backgroundColor: isWin ? 'rgba(12, 9, 7, 0.84)' : 'rgba(6, 2, 2, 0.94)',
      }}
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto allow-scroll bg-[#120c09] border border-[#c99b4f]/40 p-6 sm:p-7 text-center fade-in-ui">
        <div
          className={`text-xs tracking-[0.22em] font-display uppercase mb-2 ${
            isWin ? 'text-[#d4a964]' : 'text-[#c95346]'
          }`}
        >
          Mission {summary.missionId} · {summary.missionTitle}
        </div>
        <h2 className="font-display text-3xl tracking-widest text-[#f5e7ce] mb-3">
          {isWin ? 'Survived' : 'Claimed by the Night'}
        </h2>
        <p className="text-sm italic text-[#cbbda4] mb-6">{summary.reason}</p>

        <div className="grid grid-cols-3 gap-3 border-y border-[#c99b4f]/20 py-4 mb-6">
          <div>
            <div className="text-[11px] text-[#a99a82] uppercase tracking-wider">Time</div>
            <div className="font-mono-num text-lg text-[#f5e7ce] mt-0.5">
              {formatTimer(summary.clearTimeSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a99a82] uppercase tracking-wider">Objective</div>
            <div className="font-mono-num text-lg text-[#f5e7ce] mt-0.5">
              {summary.progress} / {summary.target}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a99a82] uppercase tracking-wider">
              {isWin && summary.bestTimeSeconds !== null ? 'Best' : 'Scares'}
            </div>
            <div className="font-mono-num text-lg text-[#d4a964] mt-0.5">
              {isWin && summary.bestTimeSeconds !== null
                ? formatTimer(summary.bestTimeSeconds)
                : summary.scaresTriggered}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {hasNext ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextMission}
              className="w-full py-3 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] font-display font-bold text-sm tracking-widest cursor-pointer transition-colors"
            >
              Next Mission ({summary.missionId + 1})
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRetry}
              className="w-full py-3 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] font-display font-bold text-sm tracking-widest cursor-pointer transition-colors"
            >
              {isWin ? 'Play Again' : 'Try Again'}
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 border border-white/15 hover:border-white/35 text-[#cbbda4] text-sm cursor-pointer transition-colors"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}
