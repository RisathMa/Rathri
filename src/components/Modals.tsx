import { useState } from 'react';
import { MISSIONS, formatTimer, getMissionMeta } from '../game/rules';
import { UI_STRINGS, getMissionText, translateRuntimeText } from '../game/i18n';
import type { Language, MissionId, QualityLevel, RunSummary, SaveData } from '../game/types';

export type TouchControlsMode = 'auto' | 'on' | 'off';

interface PauseModalProps {
  missionId: MissionId;
  save: SaveData;
  language: Language;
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
  language,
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
  const t = UI_STRINGS[language];
  const [showDev, setShowDev] = useState(false);

  const qualityLabel = (q: QualityLevel) => (q === 'low' ? t.low : q === 'medium' ? t.medium : t.high);
  const touchLabel = (m: TouchControlsMode) => (m === 'auto' ? t.auto : m === 'on' ? t.on : t.off);

  return (
    <div className="fixed inset-0 z-30 bg-[#080605]/80 flex items-center justify-center p-4 overflow-y-auto allow-scroll">
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto allow-scroll bg-[#120c09] border border-[#c99b4f]/40 p-5 sm:p-6 fade-in-ui">
        <div className="text-xs tracking-[0.18em] text-[#d4a964] font-display uppercase mb-1">
          {t.missionWord} {missionId}
        </div>
        <h2 className="font-display text-2xl tracking-widest text-[#f5e7ce] mb-5">{t.paused}</h2>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] font-display font-bold text-sm tracking-widest cursor-pointer transition-colors"
          >
            {t.resume}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 border border-[#c99b4f]/35 hover:border-[#e6b45c] text-[#efe4d0] text-sm cursor-pointer transition-colors"
          >
            {t.restartMission}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 border border-white/15 hover:border-white/35 text-[#cbbda4] text-sm cursor-pointer transition-colors"
          >
            {t.returnToTitle}
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-[#c99b4f]/20 space-y-3 text-xs text-[#cbbda4]">
          <div className="flex items-center justify-between gap-2">
            <span>{t.graphicsQuality}</span>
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
                  {qualityLabel(q)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span>{t.audio}</span>
            <button type="button" onClick={onToggleMute} className="text-[#d4a964] hover:text-[#f5e7ce] cursor-pointer">
              {save.muted ? t.muted : t.on}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span>{t.hardModeShort}</span>
            <button type="button" onClick={onToggleHardMode} className="text-[#d4a964] hover:text-[#f5e7ce] cursor-pointer">
              {save.hardMode ? t.on : t.off}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span>{t.touchControls}</span>
            <button
              type="button"
              onClick={onCycleTouchControls}
              className="text-[#d4a964] hover:text-[#f5e7ce] capitalize cursor-pointer"
            >
              {touchLabel(touchControlsMode)}
            </button>
          </div>

          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowDev((v) => !v)}
              className="text-[#9c8c76] hover:text-[#f5e7ce] cursor-pointer"
            >
              {showDev ? t.hideDevJump : t.showDevJump}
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
  language: Language;
  onRetry: () => void;
  onNextMission: () => void;
  onTitle: () => void;
}

export function SummaryModal({
  summary,
  language,
  onRetry,
  onNextMission,
  onTitle,
}: SummaryModalProps) {
  const t = UI_STRINGS[language];
  const meta = getMissionMeta(summary.missionId);
  const mText = getMissionText(summary.missionId, meta, language);
  const reasonText = translateRuntimeText(summary.reason, language) ?? summary.reason;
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
          className={`text-xs tracking-[0.2em] font-display uppercase mb-2 ${
            isWin ? 'text-[#d4a964]' : 'text-[#c95346]'
          }`}
        >
          {t.missionWord} {summary.missionId} · {mText.title}
        </div>
        <h2 className="font-display text-2xl sm:text-3xl tracking-widest text-[#f5e7ce] mb-3">
          {isWin ? t.survived : t.claimedByNight}
        </h2>
        <p className="text-sm italic text-[#cbbda4] mb-6">{reasonText}</p>

        <div className="grid grid-cols-3 gap-3 border-y border-[#c99b4f]/20 py-4 mb-6">
          <div>
            <div className="text-[11px] text-[#a99a82] uppercase tracking-wider">{t.time}</div>
            <div className="font-mono-num text-lg text-[#f5e7ce] mt-0.5">
              {formatTimer(summary.clearTimeSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a99a82] uppercase tracking-wider">{t.objective}</div>
            <div className="font-mono-num text-lg text-[#f5e7ce] mt-0.5">
              {summary.progress} / {summary.target}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a99a82] uppercase tracking-wider">
              {isWin && summary.bestTimeSeconds !== null ? t.best : t.scares}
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
              {t.nextMission} ({summary.missionId + 1})
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRetry}
              className="w-full py-3 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] font-display font-bold text-sm tracking-widest cursor-pointer transition-colors"
            >
              {isWin ? t.playAgain : t.tryAgain}
            </button>
          )}
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 border border-white/15 hover:border-white/35 text-[#cbbda4] text-sm cursor-pointer transition-colors"
          >
            {t.returnToTitle}
          </button>
        </div>
      </div>
    </div>
  );
}
