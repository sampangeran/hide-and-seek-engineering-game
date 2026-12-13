import React, { useLayoutEffect, useRef, useState } from 'react';
import { SFX } from '../game/audio';
import { MapId } from '../game/types';
import { getMapMeta, WELCOME_SPLASHES } from './uiData';

interface WelcomeScreenProps {
  ap: number;
  mapId: MapId;
  crtOn: boolean;
  muted: boolean;
  musicMuted: boolean;
  touchControls: boolean;
  onPlayShift: () => void;
  onOpenTutorial: () => void;
  onOpenLocker: () => void;
  onOpenEditor: () => void;
  onCyclePanoramaMap: () => void;
  onToggleCrt: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleTouch: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  ap,
  mapId,
  crtOn,
  muted,
  musicMuted,
  touchControls,
  onPlayShift,
  onOpenTutorial,
  onOpenLocker,
  onOpenEditor,
  onCyclePanoramaMap,
  onToggleCrt,
  onToggleMute,
  onToggleMusic,
  onToggleTouch,
}) => {
  const [splashIdx, setSplashIdx] = useState<number>(() =>
    Math.floor(Math.random() * WELCOME_SPLASHES.length),
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    window.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  const cycleSplash = () => {
    setSplashIdx((i) => (i + 1) % WELCOME_SPLASHES.length);
    SFX.unlock();
    SFX.uiClick();
  };

  const panoramaLabel = getMapMeta(mapId).label;

  return (
    <div
      ref={scrollRef}
      className="fixed inset-0 z-20 welcome-scrim flex flex-col justify-between p-4 sm:p-6 overflow-y-auto"
    >
      {/* Top Bar: Minimal AP & Live Panorama Switcher */}
      <div className="flex items-center justify-between gap-3 w-full max-w-5xl mx-auto">
        <button
          onClick={onCyclePanoramaMap}
          className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-[#101821]/85 hover:bg-[#1a2634] border border-[#445c73] text-[#c7d6e4] cursor-pointer"
          title="Switch live 3D background plant"
        >
          SCENERY: <span className="text-[#f5a623]">{panoramaLabel}</span>
        </button>

        <div className="bg-[#101821]/90 border border-[#f5a623]/80 px-3 py-1.5 text-right">
          <span className="text-[10px] uppercase tracking-widest text-[#9bb0c4] mr-2">
            ACHIEVEMENT PTS
          </span>
          <span className="font-mono-num text-sm font-black text-[#f5a623]">{ap} AP</span>
        </div>
      </div>

      {/* Center Minecraft-Inspired Blocky Title + Splash + Beveled Industrial Buttons */}
      <div className="flex flex-col items-center justify-center my-auto py-4">
        <div className="relative text-center mb-8 sm:mb-10 px-2">
          <div className="mc-title-block font-display text-5xl sm:text-7xl md:text-8xl font-extrabold tracking-tight leading-none">
            HSE
          </div>
          <div className="mc-subtitle-block font-display text-lg sm:text-2xl md:text-3xl font-bold tracking-[0.16em] mt-1.5">
            HIDE &amp; SEEK ENGINEERING
          </div>

          {/* Iconic Tilted Bouncing Yellow Splash Text */}
          <button
            type="button"
            onClick={cycleSplash}
            className="mc-splash font-display text-xs sm:text-sm md:text-base font-bold tracking-wider uppercase cursor-pointer mt-2 sm:mt-0 sm:absolute sm:-right-8 sm:-bottom-5 bg-transparent border-0"
            title="Click for another HSE tip"
          >
            {WELCOME_SPLASHES[splashIdx]}
          </button>
        </div>

        {/* Centered Beveled Minecraft-Style Industrial Button Stack */}
        <div className="w-full max-w-[390px] flex flex-col gap-3">
          <button
            onClick={onPlayShift}
            className="mc-btn mc-btn-primary w-full py-3.5 text-base sm:text-lg font-display font-bold tracking-[0.12em]"
          >
            Play Shift
          </button>

          <button
            onClick={onOpenTutorial}
            className="mc-btn w-full py-3 text-sm sm:text-base font-display font-bold tracking-[0.1em]"
          >
            How to Play
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onOpenLocker}
              className="mc-btn py-3 px-2 text-xs sm:text-sm font-display font-bold tracking-[0.08em]"
            >
              Character Locker
            </button>
            <button
              onClick={onOpenEditor}
              className="mc-btn py-3 px-2 text-xs sm:text-sm font-display font-bold tracking-[0.08em]"
            >
              64×64 Editor
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Footer: Clean Unboxed Version Info & Quick Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full max-w-5xl mx-auto text-[11px] text-[#a5b9cc]">
        <div className="font-mono-num tracking-wider uppercase text-[#c7d6e4]">
          64×64 Two-Floor Plants · 5v1 Process Stealth
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleTouch}
            className={`px-2.5 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
              touchControls
                ? 'bg-[#143038]/90 border-[#5ce1e6] text-[#c4fbff]'
                : 'bg-[#101821]/85 border-[#3d5266] text-[#9bb0c4] hover:text-white'
            }`}
          >
            Touch: {touchControls ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleCrt}
            className={`px-2.5 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
              crtOn
                ? 'bg-[#142c21]/90 border-[#39e58c] text-[#a8ffd0]'
                : 'bg-[#101821]/85 border-[#3d5266] text-[#9bb0c4] hover:text-white'
            }`}
          >
            CRT: {crtOn ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleMusic}
            className={`px-2.5 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
              !musicMuted && !muted
                ? 'bg-[#1a2433]/90 border-[#f5a623] text-[#ffe0a3]'
                : 'bg-[#101821]/85 border-[#3d5266] text-[#9bb0c4] hover:text-white'
            }`}
          >
            Music: {!musicMuted && !muted ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleMute}
            className={`px-2.5 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
              !muted
                ? 'bg-[#101821]/85 border-[#4c647b] text-[#e6eff7]'
                : 'bg-[#361518]/90 border-[#ff4d4f] text-[#ffb8b9]'
            }`}
          >
            SFX: {muted ? 'OFF' : 'ON'}
          </button>
        </div>
      </div>
    </div>
  );
};
