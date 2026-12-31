import { useState, type FormEvent } from 'react';
import { Lock, Play, Volume2, VolumeX, Compass, Check, KeyRound, Unlock } from 'lucide-react';
import { MISSIONS, checkDevUnlockPassword, formatTimer } from '../game/rules';
import type { MissionId, SaveData } from '../game/types';

interface TitleOverlayProps {
  save: SaveData;
  touchMode: boolean;
  onStartMission: (id: MissionId) => void;
  onUnlockAllMissions: () => void;
  onToggleHardMode: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  save,
  touchMode,
  onStartMission,
  onUnlockAllMissions,
  onToggleHardMode,
  onToggleMute,
}: TitleOverlayProps) {
  const [showSelect, setShowSelect] = useState(false);
  const [showPasswordBox, setShowPasswordBox] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [unlockFeedback, setUnlockFeedback] = useState<
    | null
    | { ok: true; message: string }
    | { ok: false; emoji: string; title: string; message: string }
  >(null);

  const allUnlocked = save.unlockedMission >= 6;

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = checkDevUnlockPassword(passwordInput, wrongAttempts);
    if (result.ok) {
      onUnlockAllMissions();
      setShowPasswordBox(false);
      setPasswordInput('');
      setUnlockFeedback({
        ok: true,
        message: 'Password accepted! All 6 missions are now unlocked.',
      });
    } else {
      setWrongAttempts((n) => n + 1);
      setShakeKey((k) => k + 1);
      setPasswordInput('');
      setUnlockFeedback({
        ok: false,
        emoji: result.emoji,
        title: result.title,
        message: result.message,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-[max(1rem,env(safe-area-inset-top))] sm:p-6 md:p-10 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none overflow-y-auto allow-scroll">
      {/* Subtle scrim on left third for razor-sharp typography over the dusk village tour */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(8,5,4,0.88) 0%, rgba(10,6,5,0.62) 45%, rgba(8,5,4,0.16) 78%, rgba(8,5,4,0.4) 100%)',
        }}
      />

      {/* Top row utility controls */}
      <div className="relative z-10 flex items-center justify-end gap-3 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center justify-center w-10 h-10 border border-[#c99b4f]/35 bg-[#120d0a]/80 text-[#efe4d0] hover:border-[#e6b45c] hover:text-[#ffd382] transition-colors cursor-pointer"
        >
          {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Main focal lockup anchored in left negative space */}
      <div className="relative z-10 max-w-xl my-auto py-3 fade-in-ui">
        {!showSelect ? (
          <>
            {/* Bespoke inline SVG crest & title emblem */}
            <svg
              viewBox="0 0 420 116"
              className="w-full max-w-[300px] sm:max-w-[390px] [@media(max-height:520px)]:max-w-[260px] h-auto mb-2 sm:mb-3 overflow-visible"
              role="img"
              aria-label="Rathri — Amuthu Rathriya"
            >
              {/* Oil lamp flame motif */}
              <path
                d="M22 44 C22 26, 36 14, 30 4 C44 16, 46 34, 34 44 Z"
                fill="#e89a3c"
                opacity="0.9"
              />
              <path
                d="M14 48 Q30 56 46 48 L41 58 Q30 64 19 58 Z"
                fill="#b8893c"
                stroke="#2c1d0d"
                strokeWidth="1.5"
              />
              <line x1="60" y1="54" x2="150" y2="54" stroke="#c99b4f" strokeOpacity="0.45" strokeWidth="1" />
              <text
                x="62"
                y="42"
                fill="#f5e7ce"
                fontFamily="Cinzel, Georgia, serif"
                fontSize="50"
                fontWeight="700"
                letterSpacing="10"
              >
                RATHRI
              </text>
              <text
                x="64"
                y="82"
                fill="#d4a964"
                fontFamily="Lora, Georgia, serif"
                fontStyle="italic"
                fontSize="16"
                letterSpacing="3"
              >
                Amuthu Rathriya · 6 Missions
              </text>
              <line x1="62" y1="96" x2="365" y2="96" stroke="#c99b4f" strokeOpacity="0.28" strokeWidth="1" />
            </svg>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[#d9ccb6]/90 max-w-md mb-5 sm:mb-8 [@media(max-height:520px)]:mb-4 hud-text-shadow">
              Survival horror set among misty coconut estates, clay huts, and old folklore
              crossroads. Keep your oil lamp burning until dawn.
            </p>

            <div className="flex flex-wrap items-center gap-3 pointer-events-auto">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartMission(1);
                }}
                className="flex items-center gap-2.5 px-6 sm:px-7 py-3 sm:py-3.5 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] font-display font-bold text-sm tracking-widest transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Mission 1
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowSelect(true);
                  setUnlockFeedback(null);
                }}
                className="flex items-center gap-2 px-5 py-3 sm:py-3.5 border border-[#c99b4f]/45 bg-[#140e0b]/85 hover:border-[#e6b45c] text-[#efe4d0] text-sm font-medium tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4 text-[#d4a964]" />
                Select Mission
              </button>
            </div>

            {/* Quiet Hard Mode toggle */}
            <div className="mt-4 sm:mt-5 pointer-events-auto">
              <button
                type="button"
                onClick={onToggleHardMode}
                aria-pressed={save.hardMode}
                className="text-xs tracking-wide text-[#cbbda4] hover:text-[#f5e7ce] transition-colors cursor-pointer flex items-center gap-2"
              >
                <span
                  className={`inline-block w-3.5 h-3.5 border transition-colors ${
                    save.hardMode
                      ? 'bg-[#c98836] border-[#e6b45c]'
                      : 'bg-transparent border-[#c99b4f]/50'
                  }`}
                />
                <span>Hard Mode — Hide radar minimap</span>
              </button>
            </div>
          </>
        ) : (
          <div className="pointer-events-auto bg-[#100b08]/94 border border-[#c99b4f]/35 p-4 sm:p-6 w-full max-w-lg fade-in-ui">
            <div className="flex items-center justify-between border-b border-[#c99b4f]/20 pb-3 mb-3">
              <h2 className="font-display text-base sm:text-lg tracking-widest text-[#f5e7ce]">
                Choose Mission
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowSelect(false);
                  setShowPasswordBox(false);
                }}
                className="text-xs text-[#d4a964] hover:text-[#f5e7ce] cursor-pointer px-2 py-1"
              >
                Back
              </button>
            </div>

            <div className="space-y-2 max-h-[52dvh] overflow-y-auto allow-scroll pr-1">
              {MISSIONS.map((m) => {
                const unlocked = m.id <= save.unlockedMission;
                const completed = save.completed.includes(m.id);
                const best = save.bestTimes[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onStartMission(m.id)}
                    className={`w-full text-left p-3 border transition-colors flex items-start justify-between gap-3 ${
                      unlocked
                        ? 'border-[#c99b4f]/25 bg-[#19110d]/85 hover:border-[#e6b45c] hover:bg-[#231711] cursor-pointer'
                        : 'border-white/10 bg-[#0d0907]/60 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xs tracking-widest text-[#d4a964]">
                          {m.code}.
                        </span>
                        <span className="font-semibold text-sm text-[#f5e7ce] truncate">
                          {m.title}
                        </span>
                        {completed && <Check className="w-3.5 h-3.5 text-[#d4a964] shrink-0" />}
                      </div>
                      <div className="text-xs text-[#b8a992] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{m.timeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.implementedLevel === 'full' ? 'Full chapter' : 'Preview chapter'}</span>
                        {best !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num text-[#d4a964]">Best {formatTimer(best)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {!unlocked && <Lock className="w-4 h-4 text-[#8c7e6a] shrink-0 mt-1" />}
                  </button>
                );
              })}
            </div>

            {/* Dev unlock all missions password gate */}
            <div className="mt-3 pt-3 border-t border-[#c99b4f]/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a99a82]">
                {allUnlocked ? (
                  <span className="flex items-center gap-1.5 text-[#d4a964]">
                    <Unlock className="w-3.5 h-3.5" />
                    All missions unlocked
                  </span>
                ) : (
                  <button
                    type="button"
                    data-testid="dev-unlock-btn"
                    onClick={() => {
                      setShowPasswordBox((v) => !v);
                      setUnlockFeedback(null);
                    }}
                    className="flex items-center gap-1.5 hover:text-[#f5e7ce] transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#d4a964]" />
                    <span>Dev unlock all missions</span>
                  </button>
                )}
                <span className="font-mono-num">
                  Saved {save.completed.length} / 6
                </span>
              </div>

              {showPasswordBox && !allUnlocked && (
                <form
                  onSubmit={handlePasswordSubmit}
                  className="bg-[#18110c] border border-[#c99b4f]/35 p-3 space-y-2 fade-in-ui"
                >
                  <label
                    htmlFor="dev-unlock-password"
                    className="block text-[11px] uppercase tracking-wider text-[#d4a964]"
                  >
                    Enter password to unlock all missions
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="dev-unlock-password"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Password"
                      className="flex-1 min-w-0 px-3 py-2 bg-[#0d0907] border border-[#c99b4f]/40 text-sm text-[#f5e7ce] font-mono-num placeholder:text-[#6f614d] focus:outline-none focus:border-[#e6b45c]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#c98836] hover:bg-[#dc9b45] text-[#110b06] text-xs font-display font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Unlock
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasswordBox(false);
                        setPasswordInput('');
                        setUnlockFeedback(null);
                      }}
                      className="px-2.5 py-2 border border-white/15 text-[#cbbda4] hover:text-[#f5e7ce] text-xs cursor-pointer shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {unlockFeedback && (
                unlockFeedback.ok ? (
                  <div
                    role="status"
                    data-testid="dev-unlock-success"
                    className="px-3 py-2 bg-[#162214]/90 border border-[#6ca05f]/60 text-xs text-[#d7f0cf]"
                  >
                    {unlockFeedback.message}
                  </div>
                ) : (
                  <div
                    key={shakeKey}
                    role="alert"
                    data-testid="dev-unlock-error"
                    className="flex items-start gap-2.5 px-3 py-2.5 bg-[#2a1411]/92 border border-[#d4604d]/65 text-xs text-[#fad5cf] shake-funny"
                  >
                    <span className="text-xl leading-none shrink-0" aria-hidden="true">
                      {unlockFeedback.emoji}
                    </span>
                    <div>
                      <div className="font-semibold text-[#ffe3de]">{unlockFeedback.title}</div>
                      <div className="text-[#f0c5be] mt-0.5 leading-snug">{unlockFeedback.message}</div>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom control hint line adapted for mobile vs desktop */}
      <div className="relative z-10 text-[11px] sm:text-xs text-[#cbbda4]/85 tracking-wide hud-text-shadow flex flex-wrap items-center gap-x-2.5 gap-y-1 shrink-0">
        {touchMode ? (
          <>
            <span>Left thumb Move</span>
            <span aria-hidden="true">·</span>
            <span>Right thumb Look</span>
            <span aria-hidden="true">·</span>
            <span>Tap buttons for Jump, Run, Hit, Lamp &amp; Use</span>
          </>
        ) : (
          <>
            <span>WASD Move</span>
            <span aria-hidden="true">·</span>
            <span>Space Jump</span>
            <span aria-hidden="true">·</span>
            <span>Shift Run</span>
            <span aria-hidden="true">·</span>
            <span>Q Hit (Stun 5s)</span>
            <span aria-hidden="true">·</span>
            <span>F Lamp</span>
            <span aria-hidden="true">·</span>
            <span>E Interact</span>
            <span aria-hidden="true">·</span>
            <span>Esc Pause</span>
          </>
        )}
      </div>
    </div>
  );
}
