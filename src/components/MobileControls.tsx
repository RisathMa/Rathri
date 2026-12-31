import { useRef, useState } from 'react';
import { ArrowUp, Flame, Hand, Sword, Zap } from 'lucide-react';
import { UI_STRINGS } from '../game/i18n';
import type { Language, MobileInputState } from '../game/types';

interface MobileControlsProps {
  visible: boolean;
  language: Language;
  missionId?: number;
  lampOn: boolean;
  runToggleOn: boolean;
  hitFreezeSeconds?: number;
  hitCount?: number;
  onInput: (patch: Partial<MobileInputState>) => void;
  onToggleLamp: () => void;
  onInteract: () => void;
  onJump: () => void;
  onHit: () => void;
  onToggleRun: () => void;
}

function findTouchById(list: React.TouchList, id: number): React.Touch | null {
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.identifier === id) return t;
  }
  return null;
}

export function MobileControls({
  visible,
  language,
  missionId,
  lampOn,
  runToggleOn,
  hitFreezeSeconds = 0,
  hitCount = 0,
  onInput,
  onToggleLamp,
  onInteract,
  onJump,
  onHit,
  onToggleRun,
}: MobileControlsProps) {
  const t = UI_STRINGS[language];
  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  if (!visible) return null;

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    joyTouchId.current = t.identifier;
    joyOrigin.current = { x: t.clientX, y: t.clientY };
    setKnob({ x: 0, y: 0 });
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null || !joyOrigin.current) return;
    const t = findTouchById(e.touches, joyTouchId.current);
    if (!t) return;
    const maxR = 40;
    const dx = t.clientX - joyOrigin.current.x;
    const dy = t.clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setKnob({ x: kx, y: ky });
    onInput({ moveX: kx / maxR, moveY: ky / maxR });
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null) return;
    if (findTouchById(e.changedTouches, joyTouchId.current) || e.type === 'touchcancel') {
      joyTouchId.current = null;
      joyOrigin.current = null;
      setKnob({ x: 0, y: 0 });
      onInput({ moveX: 0, moveY: 0 });
    }
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null || !lookLast.current) return;
    const t = findTouchById(e.touches, lookTouchId.current);
    if (!t) return;
    const dx = t.clientX - lookLast.current.x;
    const dy = t.clientY - lookLast.current.y;
    lookLast.current = { x: t.clientX, y: t.clientY };
    onInput({ lookDeltaX: dx, lookDeltaY: dy });
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    if (findTouchById(e.changedTouches, lookTouchId.current) || e.type === 'touchcancel') {
      lookTouchId.current = null;
      lookLast.current = null;
    }
  };

  const hitFrozen = hitFreezeSeconds > 0;

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none">
      {/* Right-half touch drag area for camera look (independent multi-touch ID) */}
      <div
        className="absolute inset-y-14 right-0 w-[55%] pointer-events-auto"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Virtual Left Joystick (independent multi-touch ID, compact on short landscape phones) */}
      <div
        className="absolute bottom-[max(5.75rem,calc(env(safe-area-inset-bottom)+5.25rem))] left-[max(1rem,env(safe-area-inset-left))] [@media(max-height:520px)]:bottom-[max(5.75rem,calc(env(safe-area-inset-bottom)+5.25rem))] w-28 h-28 [@media(max-height:520px)]:w-24 [@media(max-height:520px)]:h-24 rounded-full border border-[#c99b4f]/45 bg-[#120d0a]/55 pointer-events-auto flex items-center justify-center"
        aria-label="Movement joystick"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="w-11 h-11 [@media(max-height:520px)]:w-9 [@media(max-height:520px)]:h-9 rounded-full bg-[#c99b4f]/72 border border-[#f5e7ce]/65 pointer-events-none"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Thumb-friendly Mobile Action Cluster: Use, Lamp, Jump, Run (toggle), Hit */}
      <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] grid grid-cols-2 gap-2.5 [@media(max-height:520px)]:gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label={t.interactAria}
          onTouchStart={(e) => {
            e.preventDefault();
            onInteract();
          }}
          onClick={onInteract}
          className="w-12 h-12 [@media(max-height:520px)]:w-11 [@media(max-height:520px)]:h-11 rounded-full border border-[#d4a964]/65 bg-[#18110c]/88 text-[#f5e7ce] flex flex-col items-center justify-center active:scale-95 transition-transform"
        >
          <Hand className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5 truncate max-w-[44px]">{t.use}</span>
        </button>

        <button
          type="button"
          aria-label={t.toggleLampAria}
          onTouchStart={(e) => {
            e.preventDefault();
            onToggleLamp();
          }}
          onClick={onToggleLamp}
          className={`w-12 h-12 [@media(max-height:520px)]:w-11 [@media(max-height:520px)]:h-11 rounded-full border flex flex-col items-center justify-center active:scale-95 transition-transform ${
            lampOn
              ? 'border-[#f5a442] bg-[#36210e]/88 text-[#ffd282]'
              : 'border-[#c99b4f]/40 bg-[#140e0a]/85 text-[#9c8c76]'
          }`}
        >
          <Flame className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5 truncate max-w-[44px]">{t.lampShort}</span>
        </button>

        <button
          type="button"
          aria-label={t.jumpAria}
          onTouchStart={(e) => {
            e.preventDefault();
            onJump();
          }}
          onClick={onJump}
          className="w-12 h-12 [@media(max-height:520px)]:w-11 [@media(max-height:520px)]:h-11 rounded-full border border-[#d4a964]/65 bg-[#18110c]/88 text-[#f5e7ce] flex flex-col items-center justify-center active:scale-95 transition-transform"
        >
          <ArrowUp className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5 truncate max-w-[44px]">{t.jump}</span>
        </button>

        <button
          type="button"
          aria-label={runToggleOn ? t.stopRunAria : t.runAria}
          aria-pressed={runToggleOn}
          onTouchStart={(e) => {
            e.preventDefault();
            onToggleRun();
          }}
          onClick={onToggleRun}
          className={`w-12 h-12 [@media(max-height:520px)]:w-11 [@media(max-height:520px)]:h-11 rounded-full border flex flex-col items-center justify-center active:scale-95 transition-transform ${
            runToggleOn
              ? 'border-[#e6b45c] bg-[#c98836] text-[#120c06]'
              : 'border-[#c99b4f]/45 bg-[#140e0a]/85 text-[#efe4d0]'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5 truncate max-w-[44px]">{t.run}</span>
        </button>

        <button
          type="button"
          disabled={hitFrozen}
          aria-label={hitFrozen ? t.hitFrozenAria : t.hitAria}
          onTouchStart={(e) => {
            e.preventDefault();
            if (!hitFrozen) onHit();
          }}
          onClick={onHit}
          className={`col-span-2 h-12 [@media(max-height:520px)]:h-10 rounded-full border flex items-center justify-center gap-1.5 font-medium text-xs font-mono-num active:scale-95 transition-transform ${
            hitFrozen
              ? 'border-[#72b9e0]/60 bg-[#111e27]/90 text-[#9fcce3] opacity-85'
              : 'border-[#f5a442]/80 bg-[#2b170e]/92 text-[#ffd894]'
          }`}
        >
          <Sword className="w-4 h-4" />
          <span>
            {hitFrozen
              ? `${t.frozen} ${Math.ceil(hitFreezeSeconds)}s`
              : missionId === 6
                ? `${t.hit} ${hitCount}/11`
                : t.hit}
          </span>
        </button>
      </div>
    </div>
  );
}
