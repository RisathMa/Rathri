import { useEffect, useRef } from 'react';
import { Flame, Pause, Volume2, VolumeX, ArrowUp, Zap, Sword } from 'lucide-react';
import { UI_STRINGS, getMissionText, translateRuntimeText } from '../game/i18n';
import { getMissionMeta } from '../game/rules';
import type { HudSnapshot, Language } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  language: Language;
  touchMode: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onJump: () => void;
  onToggleRun: () => void;
  onHit: () => void;
}

export function HudOverlay({
  hud,
  language,
  touchMode,
  onToggleMute,
  onPause,
  onJump,
  onToggleRun,
  onHit,
}: HudOverlayProps) {
  const t = UI_STRINGS[language];
  const meta = getMissionMeta(hud.missionId);
  const mText = getMissionText(hud.missionId, meta, language);
  const captionText = translateRuntimeText(hud.caption, language);
  const interactText = translateRuntimeText(hud.interactPrompt, language);
  const radarRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (hud.hardMode) return;
    const canvas = radarRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size * 0.5;
    const range = 36; // meters radius shown on minimap
    const scale = (half - 8) / range;

    ctx.clearRect(0, 0, size, size);

    // Dark parchment/obsidian dial
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = 'rgba(13, 10, 8, 0.82)';
    ctx.fillRect(0, 0, size, size);

    // Concentric range rings
    ctx.strokeStyle = 'rgba(201, 155, 79, 0.16)';
    ctx.lineWidth = 1;
    [0.35, 0.7].forEach((frac) => {
      ctx.beginPath();
      ctx.arc(half, half, (half - 6) * frac, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(half, 6);
    ctx.lineTo(half, size - 6);
    ctx.moveTo(6, half);
    ctx.lineTo(size - 6, half);
    ctx.stroke();

    // Rotate blips relative to player yaw so UP is always forward
    const cos = Math.cos(hud.playerYaw);
    const sin = Math.sin(hud.playerYaw);

    for (const blip of hud.radarBlips) {
      const dx = blip.x - hud.playerX;
      const dz = blip.z - hud.playerZ;
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      const dist = Math.hypot(rx, rz);
      const clampedScale = dist > range ? (range / dist) * scale : scale;
      const px = half + rx * clampedScale;
      const py = half + rz * clampedScale;

      if (blip.kind === 'pen') {
        ctx.strokeStyle = '#d4a964';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(px - 5, py - 5, 10, 10);
      } else if (blip.kind === 'cow') {
        ctx.fillStyle = '#efe4d0';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'cow-penned') {
        ctx.fillStyle = '#7ba862';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'objective') {
        ctx.fillStyle = '#f2b84b';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'threat') {
        ctx.fillStyle = blip.urgent ? '#ef4444' : '#c24136';
        ctx.beginPath();
        ctx.moveTo(px, py - 4.5);
        ctx.lineTo(px + 4, py + 3.5);
        ctx.lineTo(px - 4, py + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Player chevron at center facing up
    ctx.fillStyle = '#f5e7ce';
    ctx.beginPath();
    ctx.moveTo(half, half - 5);
    ctx.lineTo(half + 4, half + 4);
    ctx.lineTo(half, half + 1.5);
    ctx.lineTo(half - 4, half + 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Brass rim
    ctx.strokeStyle = 'rgba(201, 155, 79, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }, [hud.hardMode, hud.playerX, hud.playerZ, hud.playerYaw, hud.radarBlips]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Permanent atmospheric vignette + fear crimson overlay */}
      <div className="absolute inset-0 horror-vignette" />
      <div
        className="absolute inset-0 fear-vignette transition-opacity duration-200"
        style={{ opacity: Math.min(0.92, hud.fear * 0.95) }}
      />

      {/* Subtle center crosshair dot */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#efe4d0]/60"
        style={{ boxShadow: '0 0 4px rgba(0,0,0,0.9)' }}
      />

      {/* Top-Left: Objective + Village Time */}
      <div className="absolute top-[max(0.85rem,env(safe-area-inset-top))] left-[max(0.85rem,env(safe-area-inset-left))] md:top-6 md:left-6 max-w-[62vw] md:max-w-xs hud-text-shadow">
        <div className="text-[10px] md:text-[11px] tracking-[0.14em] text-[#d4a964] font-display uppercase truncate">
          {t.missionWord} {hud.missionId} · {mText.title}
        </div>
        <div className="flex items-baseline gap-2.5 md:gap-3 mt-1">
          <span
            className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-[#f5e7ce] font-mono-num leading-none"
            data-testid="objective-counter"
          >
            {hud.progress} / {hud.target}
          </span>
          <span className="text-[11px] md:text-xs text-[#d6c6ad]">{mText.objectiveLabel}</span>
        </div>
        <div className="mt-1 text-[11px] md:text-xs font-mono-num text-[#cbbda4] flex items-center gap-2">
          <span>{hud.clockText}</span>
          <span aria-hidden="true">·</span>
          <span>
            {hud.missionId === 6
              ? t.bloodMoon
              : hud.nightProgress > 0.72
                ? t.deepNight
                : hud.nightProgress > 0.35
                  ? t.duskFading
                  : t.dusk}
          </span>
        </div>
      </div>

      {/* Top-Right: Utility Buttons + Optional Radar Minimap */}
      <div className="absolute top-[max(0.85rem,env(safe-area-inset-top))] right-[max(0.85rem,env(safe-area-inset-right))] md:top-6 md:right-6 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? t.unmuteAudioAria : t.muteAudioAria}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 flex items-center justify-center bg-[#120d0a]/82 border border-[#c99b4f]/38 text-[#efe4d0] hover:border-[#e6b45c] cursor-pointer transition-colors"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.pauseGameAria}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-9 h-9 flex items-center justify-center bg-[#120d0a]/82 border border-[#c99b4f]/38 text-[#efe4d0] hover:border-[#e6b45c] cursor-pointer transition-colors"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {!hud.hardMode && (
          <canvas
            ref={radarRef}
            width={112}
            height={112}
            aria-label="Estate radar minimap"
            className="w-24 h-24 md:w-28 md:h-28"
          />
        )}
      </div>

      {/* Bottom-Left: Stamina (with ghost bar) + Oil Lamp bar */}
      <div
        className={`absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] md:bottom-6 md:left-6 space-y-1.5 md:space-y-2 [@media(max-height:520px)]:bottom-[max(0.65rem,env(safe-area-inset-bottom))] [@media(max-height:520px)]:space-y-1 hud-text-shadow ${
          touchMode ? 'w-36' : 'w-36 md:w-56'
        }`}
      >
        <div>
          <div className="flex items-center justify-between text-[11px] text-[#d6c6ad] mb-1">
            <span>{t.stamina}</span>
            <span className="font-mono-num">{Math.round(hud.stamina)}</span>
          </div>
          <div className="relative h-2 bg-[#120d0a]/85 border border-[#c99b4f]/30 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#9d4a3a]/70"
              style={{ width: `${Math.max(0, Math.min(100, hud.staminaGhost))}%` }}
            />
            <div
              className="relative h-full bg-[#e3d2b3]"
              style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-[#d6c6ad] mb-1">
            <span className="flex items-center gap-1.5">
              <Flame
                className={`w-3.5 h-3.5 ${hud.lampOn ? 'text-[#f5a442]' : 'text-[#6e6354]'}`}
              />
              <span>{hud.lampOn ? t.lampOn : t.lampOff}</span>
            </span>
            <span className="font-mono-num">{Math.round(hud.oil)}</span>
          </div>
          <div className="relative h-2 bg-[#120d0a]/85 border border-[#c99b4f]/30 overflow-hidden">
            <div
              className={`h-full transition-colors ${hud.lampOn ? 'bg-[#d98932]' : 'bg-[#5c4832]'}`}
              style={{ width: `${Math.max(0, Math.min(100, hud.oil))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom-Center: Boss status timers + Enemy distracted timer + Interact prompt + whisper caption */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 text-center space-y-2 ${
          touchMode
            ? 'bottom-[max(14.5rem,calc(env(safe-area-inset-bottom)+14rem))] [@media(max-height:520px)]:bottom-[max(0.85rem,env(safe-area-inset-bottom))] w-[80vw] max-w-[300px] [@media(max-height:520px)]:w-[44vw] [@media(max-height:520px)]:max-w-[360px]'
            : 'bottom-20 lg:bottom-6 w-[76vw] lg:w-[44vw] max-w-lg'
        }`}
      >
        {(hud.hitFreezeSeconds > 0 || hud.playerSlowSeconds > 0 || hud.enemyDistractedSeconds > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hud.hitFreezeSeconds > 0 && (
              <div
                data-testid="hit-freeze-timer"
                className="inline-block px-3.5 py-1 bg-[#12202b]/92 border border-[#72b9e0]/80 text-xs font-mono-num tracking-wide text-[#bfe6fa]"
              >
                {t.hitFrozenBadge} · {hud.hitFreezeSeconds.toFixed(1)}s
              </div>
            )}
            {hud.playerSlowSeconds > 0 && (
              <div
                data-testid="slow-timer"
                className="inline-block px-3.5 py-1 bg-[#291311]/92 border border-[#d65b4c]/80 text-xs font-mono-num tracking-wide text-[#f7c1ba]"
              >
                {t.slowedBadge} · {hud.playerSlowSeconds.toFixed(1)}s
              </div>
            )}
            {hud.enemyDistractedSeconds > 0 && (
              <div
                data-testid="distract-timer"
                className="inline-block px-3.5 py-1 bg-[#291a0d]/92 border border-[#f5a442]/80 text-xs font-mono-num tracking-wide text-[#ffd894]"
              >
                {t.enemyDistractedBadge} · {hud.enemyDistractedSeconds.toFixed(1)}s
              </div>
            )}
          </div>
        )}
        {interactText && (
          <div className="inline-block px-4 py-1.5 bg-[#120d0a]/88 border border-[#d4a964]/60 text-xs font-medium tracking-wide text-[#f5e7ce]">
            {interactText}
          </div>
        )}
        {captionText && (
          <p className="text-xs md:text-[15px] italic text-[#f0e3cb] hud-text-shadow leading-snug">
            “{captionText}”
          </p>
        )}
      </div>

      {/* Bottom-Right Desktop Action Buttons: Jump, Run, Hit (hidden when touch controls are active) */}
      {!touchMode && (
      <div className="flex absolute bottom-6 right-6 items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={t.jumpAria}
          onClick={(e) => {
            e.currentTarget.blur();
            onJump();
          }}
          className={`flex items-center gap-1.5 px-3.5 py-2.5 border text-xs font-medium tracking-wide cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            !hud.isGrounded
              ? 'border-[#e6b45c] bg-[#36220f]/92 text-[#ffd894]'
              : 'border-[#c99b4f]/40 bg-[#120d0a]/85 text-[#efe4d0] hover:border-[#e6b45c]'
          }`}
        >
          <ArrowUp className="w-3.5 h-3.5 text-[#d4a964]" />
          <span>{t.jump}</span>
          <span className="text-[10px] text-[#a99a82] font-mono-num ml-0.5">[Space]</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.runToggleOn ? t.stopRunAria : t.runAria}
          aria-pressed={hud.runToggleOn}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleRun();
          }}
          className={`flex items-center gap-1.5 px-3.5 py-2.5 border text-xs font-medium tracking-wide cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            hud.runToggleOn
              ? 'border-[#e6b45c] bg-[#c98836] text-[#110b06]'
              : 'border-[#c99b4f]/40 bg-[#120d0a]/85 text-[#efe4d0] hover:border-[#e6b45c]'
          }`}
        >
          <Zap className={`w-3.5 h-3.5 ${hud.runToggleOn ? 'text-[#110b06]' : 'text-[#d4a964]'}`} />
          <span>{t.run}</span>
          <span
            className={`text-[10px] font-mono-num ml-0.5 ${
              hud.runToggleOn ? 'text-[#2e1b08]' : 'text-[#a99a82]'
            }`}
          >
            [Shift]
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          disabled={hud.hitFreezeSeconds > 0}
          aria-label={hud.hitFreezeSeconds > 0 ? t.hitFrozenAria : t.hitAria}
          onClick={(e) => {
            e.currentTarget.blur();
            onHit();
          }}
          className={`flex items-center gap-1.5 px-4 py-2.5 border text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 ${
            hud.hitFreezeSeconds > 0
              ? 'border-[#72b9e0]/55 bg-[#111e27]/90 text-[#9fcce3] cursor-not-allowed opacity-85'
              : hud.hitCooldown > 0
                ? 'border-[#c95346]/60 bg-[#2b1412]/85 text-[#f0c0b8] cursor-pointer'
                : 'border-[#d4a964]/65 bg-[#20130c]/90 text-[#f5e7ce] hover:border-[#f5a442] hover:bg-[#2d1a0f] cursor-pointer'
          }`}
        >
          <Sword className={`w-3.5 h-3.5 ${hud.hitFreezeSeconds > 0 ? 'text-[#72b9e0]' : 'text-[#f5a442]'}`} />
          <span>
            {hud.hitFreezeSeconds > 0
              ? `${t.frozen} ${Math.ceil(hud.hitFreezeSeconds)}s`
              : hud.missionId === 6
                ? `${t.hit} ${hud.hitCount}/11`
                : t.hit}
          </span>
          {hud.hitFreezeSeconds <= 0 && (
            <span className="text-[10px] text-[#a99a82] font-mono-num ml-0.5">[Q]</span>
          )}
        </button>
      </div>
      )}
    </div>
  );
}
