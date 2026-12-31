import { useRef, useState } from 'react';
import { ArrowUp, Flame, Hand, Sword, Zap } from 'lucide-react';
import type { MobileInputState } from '../game/types';

interface MobileControlsProps {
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

export function MobileControls({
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
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    joyOrigin.current = { x: t.clientX, y: t.clientY };
    setKnob({ x: 0, y: 0 });
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!joyOrigin.current) return;
    const t = e.touches[0];
    if (!t) return;
    const maxR = 42;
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

  const handleJoyEnd = () => {
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0 });
    onInput({ moveX: 0, moveY: 0 });
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!lookLast.current) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - lookLast.current.x;
    const dy = t.clientY - lookLast.current.y;
    lookLast.current = { x: t.clientX, y: t.clientY };
    onInput({ lookDeltaX: dx, lookDeltaY: dy });
  };

  const handleLookEnd = () => {
    lookLast.current = null;
  };

  const runActive = sprinting || runToggleOn;

  return (
    <div className="fixed inset-0 z-15 pointer-events-none md:hidden">
      {/* Right-half touch drag area for camera look */}
      <div
        className="absolute inset-y-16 right-0 w-1/2 pointer-events-auto"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Virtual Left Joystick */}
      <div
        className="absolute bottom-24 left-4 w-28 h-28 rounded-full border border-[#c99b4f]/45 bg-[#120d0a]/55 pointer-events-auto flex items-center justify-center"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="w-11 h-11 rounded-full bg-[#c99b4f]/70 border border-[#f5e7ce]/60"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Thumb-friendly Mobile Action Cluster: Jump, Hit, Run, Lamp, Interact */}
      <div className="absolute bottom-4 right-4 grid grid-cols-2 gap-2.5 pointer-events-auto">
        <button
          type="button"
          aria-label="Interact"
          onTouchStart={(e) => {
            e.preventDefault();
            onInteract();
          }}
          onClick={onInteract}
          className="w-12 h-12 rounded-full border border-[#d4a964]/65 bg-[#18110c]/88 text-[#f5e7ce] flex flex-col items-center justify-center"
        >
          <Hand className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5">Use</span>
        </button>

        <button
          type="button"
          aria-label="Toggle lamp"
          onTouchStart={(e) => {
            e.preventDefault();
            onToggleLamp();
          }}
          onClick={onToggleLamp}
          className={`w-12 h-12 rounded-full border flex flex-col items-center justify-center ${
            lampOn
              ? 'border-[#f5a442] bg-[#36210e]/88 text-[#ffd282]'
              : 'border-[#c99b4f]/40 bg-[#140e0a]/85 text-[#9c8c76]'
          }`}
        >
          <Flame className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5">Lamp</span>
        </button>

        <button
          type="button"
          aria-label="Jump"
          onTouchStart={(e) => {
            e.preventDefault();
            onJump();
          }}
          onClick={onJump}
          className="w-12 h-12 rounded-full border border-[#d4a964]/65 bg-[#18110c]/88 text-[#f5e7ce] flex flex-col items-center justify-center"
        >
          <ArrowUp className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5">Jump</span>
        </button>

        <button
          type="button"
          aria-label="Run"
          onTouchStart={(e) => {
            e.preventDefault();
            setSprinting(true);
            onInput({ sprint: true });
          }}
          onTouchEnd={() => {
            setSprinting(false);
            onInput({ sprint: false });
          }}
          onTouchCancel={() => {
            setSprinting(false);
            onInput({ sprint: false });
          }}
          onClick={onToggleRun}
          className={`w-12 h-12 rounded-full border flex flex-col items-center justify-center ${
            runActive
              ? 'border-[#e6b45c] bg-[#c98836] text-[#120c06]'
              : 'border-[#c99b4f]/45 bg-[#140e0a]/85 text-[#efe4d0]'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span className="text-[9px] leading-none mt-0.5">Run</span>
        </button>

        <button
          type="button"
          disabled={hitFreezeSeconds > 0}
          aria-label={hitFreezeSeconds > 0 ? 'Hit frozen' : 'Hit enemy'}
          onTouchStart={(e) => {
            e.preventDefault();
            if (hitFreezeSeconds <= 0) onHit();
          }}
          onClick={onHit}
          className={`col-span-2 h-12 rounded-full border flex items-center justify-center gap-1.5 font-medium text-xs font-mono-num ${
            hitFreezeSeconds > 0
              ? 'border-[#72b9e0]/60 bg-[#111e27]/90 text-[#9fcce3] opacity-85'
              : 'border-[#f5a442]/80 bg-[#2b170e]/92 text-[#ffd894]'
          }`}
        >
          <Sword className="w-4 h-4" />
          <span>
            {hitFreezeSeconds > 0
              ? `Frozen ${Math.ceil(hitFreezeSeconds)}s`
              : missionId === 6
                ? `Hit ${hitCount}/11`
                : 'Hit'}
          </span>
        </button>
      </div>
    </div>
  );
}
