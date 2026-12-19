import React, { useLayoutEffect, useRef, useState } from 'react';
import { SFX } from '../game/audio';

interface TutorialOverlayProps {
  initialTab: 'desktop' | 'touch';
  launchMode: boolean; // true when auto-shown right before first shift
  onConfirm: () => void;
  onClose: () => void;
}

const KEYBOARD_BINDINGS: Array<{ keys: string[]; action: string; note: string }> = [
  { keys: ['W', 'A', 'S', 'D'], action: 'Move', note: 'Arrow keys also supported' },
  { keys: ['Space'], action: 'Jump', note: 'Vault bollards, pumps & narrow canals' },
  { keys: ['Shift'], action: 'Sprint', note: 'Hold to run fast (creates sound ripples)' },
  { keys: ['R'], action: 'Interact', note: 'Hide/Exit vessel, pull valve, use PLC/DCS, or knock' },
  { keys: ['V'], action: '1st / 3rd Cam', note: 'Hider perspective toggle (F5 also works)' },
  {
    keys: ['F'],
    action: 'Stun / Thermal Pulse',
    note: 'Hider: 3.5m stun (3.5s, 2:00 CD) · Seeker: sonar scan',
  },
  {
    keys: ['G'],
    action: 'Active Tactical Perk',
    note: 'Trigger equipped Active Perk (Overdrive, Shroud, Flare, or Turbo Vent)',
  },
  { keys: ['M'], action: 'Plant Minimap', note: 'Toggle radar · click LOCAL / 64×64 to zoom' },
  { keys: ['Esc'], action: 'Pause Menu', note: 'Pause shift or reopen this controls guide' },
];

const MOUSE_BINDINGS: Array<{ input: string; action: string; note: string }> = [
  { input: 'Click Viewport + Move', action: '360° Free Look', note: 'Or hold Right-Click & drag without locking' },
  { input: 'Left Click (Locked)', action: 'Quick Interact', note: 'Same as pressing [R] on targeted equipment' },
  { input: 'Scroll Wheel / + −', action: '3rd-Person Zoom', note: 'Smoothly zoom in or out (2.2m to 12.5m)' },
];

const TOUCH_GESTURES: Array<{ gesture: string; action: string; accent: string; note: string }> = [
  {
    gesture: 'Left Thumb D-Pad',
    action: 'Move & Strafe',
    accent: '#f5a623',
    note: 'Tap arrows or slide your thumb diagonally across the pad.',
  },
  {
    gesture: '1-Finger Screen Drag',
    action: '360° Look Around',
    accent: '#39e58c',
    note: 'Drag anywhere on the open viewport to rotate camera yaw & pitch.',
  },
  {
    gesture: '2-Finger Pinch',
    action: 'Zoom 3rd-Person View',
    accent: '#5ce1e6',
    note: 'Spread fingers to zoom in or pinch together to zoom out smoothly.',
  },
  {
    gesture: 'Right Thumb Deck',
    action: 'Action · Stun/Pulse · Jump',
    accent: '#e2e8f0',
    note: 'Tap ACTION to hide/knock, STUN/PULSE for abilities, JUMP to vault, HOLD SPRINT to run.',
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  initialTab,
  launchMode,
  onConfirm,
  onClose,
}) => {
  const [tab, setTab] = useState<'desktop' | 'touch'>(initialTab);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    window.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
  }, [tab]);

  const selectTab = (next: 'desktop' | 'touch') => {
    setTab(next);
    SFX.unlock();
    SFX.uiClick();
  };

  return (
    <div
      ref={scrollRef}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 bg-[#090e14]/82 flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#111a24] border-2 border-[#5ce1e6] shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0c131b] border-b border-[#2b3e50]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#5ce1e6]">
              OPERATOR CONTROLS BRIEFING
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-[#f2f7fc]">
              HOW TO PLAY
            </h2>
          </div>

          {/* Device Tab Switcher */}
          <div className="flex border border-[#3a5066] bg-[#0a1017]">
            <button
              onClick={() => selectTab('desktop')}
              className={`px-3 py-2 text-xs font-display font-bold uppercase tracking-wider cursor-pointer ${
                tab === 'desktop'
                  ? 'bg-[#1c3242] text-[#f5f9fc] border-b-2 border-[#f5a623]'
                  : 'text-[#89a0b5] hover:text-white'
              }`}
            >
              Keyboard &amp; Mouse
            </button>
            <button
              onClick={() => selectTab('touch')}
              className={`px-3 py-2 text-xs font-display font-bold uppercase tracking-wider cursor-pointer ${
                tab === 'touch'
                  ? 'bg-[#1c3242] text-[#f5f9fc] border-b-2 border-[#5ce1e6]'
                  : 'text-[#89a0b5] hover:text-white'
              }`}
            >
              Mobile &amp; Tablet
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4">
          {tab === 'desktop' ? (
            <>
              {/* Keyboard Keycaps Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {KEYBOARD_BINDINGS.map((b) => (
                  <div
                    key={b.action}
                    className="flex items-center justify-between gap-3 p-2.5 bg-[#0d151e] border border-[#26384a]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#eef4fa]">{b.action}</div>
                      <div className="text-[11px] text-[#8fa6bc] leading-snug">{b.note}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {b.keys.map((k) => (
                        <span key={k} className="kbd-cap">
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Mouse Controls Strip */}
              <div>
                <div className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#f5a623] mb-2">
                  Mouse Controls
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {MOUSE_BINDINGS.map((m) => (
                    <div
                      key={m.action}
                      className="p-2.5 bg-[#0d151e] border border-[#2d4155]"
                    >
                      <div className="font-mono-num text-[11px] font-bold text-[#5ce1e6]">
                        {m.input}
                      </div>
                      <div className="text-xs font-bold text-[#eef4fa] mt-1">{m.action}</div>
                      <div className="text-[11px] text-[#8fa6bc] mt-0.5 leading-snug">{m.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Visual Touch Layout Diagram */}
              <div className="bg-[#0b121a] border border-[#2b3f52] p-3.5">
                <div className="grid grid-cols-3 gap-3 items-center text-center">
                  {/* Left D-Pad Sketch */}
                  <div className="flex flex-col items-center">
                    <div className="w-20 h-20 grid grid-cols-3 grid-rows-3 gap-0.5 p-1 bg-[#121c27] border border-[#4a647d]">
                      <div />
                      <div className="bg-[#233447] text-[10px] font-bold flex items-center justify-center text-[#f5a623]">▲</div>
                      <div />
                      <div className="bg-[#233447] text-[10px] font-bold flex items-center justify-center text-[#f5a623]">◀</div>
                      <div className="bg-[#0d141c]" />
                      <div className="bg-[#233447] text-[10px] font-bold flex items-center justify-center text-[#f5a623]">▶</div>
                      <div />
                      <div className="bg-[#233447] text-[10px] font-bold flex items-center justify-center text-[#f5a623]">▼</div>
                      <div />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#f5a623] mt-1.5">
                      Left Thumb Move
                    </span>
                  </div>

                  {/* Center Viewport Gestures */}
                  <div className="flex flex-col items-center justify-center p-2 border border-dashed border-[#3f5972] bg-[#101924]">
                    <div className="font-display text-xs font-bold text-[#5ce1e6]">
                      1-Finger Drag
                    </div>
                    <div className="text-[10px] text-[#9ab0c4]">Rotate Camera</div>
                    <div className="w-full border-t border-[#273a4c] my-1.5" />
                    <div className="font-display text-xs font-bold text-[#39e58c]">
                      2-Finger Pinch
                    </div>
                    <div className="text-[10px] text-[#9ab0c4]">Zoom 3rd-Person</div>
                  </div>

                  {/* Right Action Buttons Sketch */}
                  <div className="flex flex-col items-center">
                    <div className="w-24 flex flex-col gap-1">
                      <div className="px-1.5 py-1 bg-[#1b2c3b] border border-[#f5a623] text-[9px] font-bold text-[#ffd58a]">
                        VIEW 1ST/3RD
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <div className="py-1.5 bg-[#163024] border border-[#39e58c] text-[9px] font-bold text-[#b8ffda]">
                          ACTION
                        </div>
                        <div className="py-1.5 bg-[#152d36] border border-[#5ce1e6] text-[9px] font-bold text-[#c7fbff]">
                          JUMP
                        </div>
                      </div>
                      <div className="py-1 bg-[#2b2010] border border-[#f5a623] text-[9px] font-bold text-[#ffe2ad]">
                        HOLD SPRINT
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#39e58c] mt-1.5">
                      Right Thumb Deck
                    </span>
                  </div>
                </div>
              </div>

              {/* Touch Gesture Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TOUCH_GESTURES.map((g) => (
                  <div
                    key={g.gesture}
                    className="p-3 bg-[#0d151e] border border-[#26384a] border-l-3"
                    style={{ borderLeftColor: g.accent }}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: g.accent }}>
                      {g.gesture}
                    </div>
                    <div className="text-xs font-bold text-[#eef4fa] mt-0.5">{g.action}</div>
                    <p className="text-[11px] text-[#8fa6bc] mt-1 leading-snug">{g.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick 2-Floor & Pond Reminder */}
          <div className="p-3 bg-[#0c1820] border border-[#2a495c] text-xs text-[#b8d4e6] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#f5a623]">Tip:</strong> Climb yellow stairs to{' '}
              <strong className="text-[#5ce1e6]">Floor 1 Catwalks</strong>, fire your{' '}
              <strong className="text-[#39e58c]">[G] Active Perk</strong> during{' '}
              <strong className="text-[#f5a623]">Toxic Gas Leaks</strong> or{' '}
              <strong className="text-[#5ce1e6]">Power Brownouts</strong>, and spend Shift Credits
              in Locker &amp; Perks.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0c131b] border-t border-[#2b3e50]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#1a2531] hover:bg-[#243344] border border-[#455d75] text-[#c9d7e5] cursor-pointer"
          >
            {launchMode ? 'Back to Setup' : 'Close'}
          </button>
          <button
            onClick={onConfirm}
            className="mc-btn mc-btn-primary px-7 py-2.5 text-sm font-display font-bold tracking-[0.1em]"
          >
            {launchMode ? 'Launch Shift →' : 'Got It'}
          </button>
        </div>
      </div>
    </div>
  );
};
