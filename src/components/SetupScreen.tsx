import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SFX } from '../game/audio';
import {
  ACTIVE_PERKS,
  ActivePerkId,
  DIFFS,
  DifficultyId,
  getActivePerkSpec,
  getPassivePerkSpec,
  GraphicsQuality,
  MapId,
  PASSIVE_PERKS,
  PassivePerkId,
  ProgressData,
  Role,
  ShiftConfig,
} from '../game/types';
import {
  FLOORS_PONDS_GUIDE,
  getMapLegend,
  getMapMeta,
  MAP_CATALOG,
  SHIFT_RULES_GUIDE,
} from './uiData';

export type SetupStep = 'role' | 'map' | 'difficulty';
type GuideTab = 'units' | 'terrain' | 'rules';

interface SetupScreenProps {
  step: SetupStep;
  config: ShiftConfig;
  progress: ProgressData;
  ap: number;
  previewUrls: Record<number, string>;
  mapThumbnails: Partial<Record<MapId, string>>;
  muted: boolean;
  musicMuted: boolean;
  touchControls: boolean;
  onChangeStep: (next: SetupStep) => void;
  onUpdateConfig: (partial: Partial<ShiftConfig>) => void;
  onEquipActivePerk: (id: ActivePerkId) => void;
  onEquipPassivePerk: (id: PassivePerkId) => void;
  onSelectCustomSlot: (slotId: string) => void;
  onHoverMap: (mapId: MapId | null) => void;
  onRequestMapThumbnails: () => void;
  onBackToWelcome: () => void;
  onStartShift: () => void;
  onOpenTutorial: () => void;
  onOpenLocker: (tab?: 'perks' | 'outfits' | 'colors') => void;
  onOpenEditor: () => void;
  onToggleTouch: () => void;
  onToggleCrt: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  onToggleShowFps: () => void;
}

const STEPS: Array<{ id: SetupStep; num: string; label: string }> = [
  { id: 'role', num: '01', label: 'Choose Role' },
  { id: 'map', num: '02', label: 'Choose Map' },
  { id: 'difficulty', num: '03', label: 'Loadout & Tier' },
];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  step,
  config,
  progress,
  ap,
  previewUrls,
  mapThumbnails,
  muted,
  musicMuted,
  touchControls,
  onChangeStep,
  onUpdateConfig,
  onEquipActivePerk,
  onEquipPassivePerk,
  onSelectCustomSlot,
  onHoverMap,
  onRequestMapThumbnails,
  onBackToWelcome,
  onStartShift,
  onOpenTutorial,
  onOpenLocker,
  onOpenEditor,
  onToggleTouch,
  onToggleCrt,
  onToggleMute,
  onToggleMusic,
  onChangeGraphicsQuality,
  onToggleShowFps,
}) => {
  const [guideTab, setGuideTab] = useState<GuideTab>('rules');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const scrollToTop = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = 0;
      el.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
    }
    window.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  useLayoutEffect(() => {
    scrollToTop();
    const raf = window.requestAnimationFrame(() => scrollToTop());
    return () => window.cancelAnimationFrame(raf);
  }, [step, scrollToTop]);

  useEffect(() => {
    if (step === 'map' || step === 'difficulty') {
      onRequestMapThumbnails();
    }
  }, [step, onRequestMapThumbnails]);

  const activeMapMeta = getMapMeta(config.mapId);
  const activeLegend = getMapLegend(config.mapId);
  const stepIdx = STEPS.findIndex((s) => s.id === step);

  const goStep = (next: SetupStep) => {
    const nextIdx = STEPS.findIndex((s) => s.id === next);
    onHoverMap(null);
    onChangeStep(next);
    scrollToTop();
    SFX.unlock();
    if (nextIdx < stepIdx) SFX.uiBack();
    else SFX.uiStep();
  };

  const selectRole = (role: Role) => {
    onUpdateConfig({ role });
  };

  const handleBack = () => {
    scrollToTop();
    if (step === 'role') {
      SFX.unlock();
      SFX.uiBack();
      onBackToWelcome();
    } else if (step === 'map') goStep('role');
    else goStep('map');
  };

  const handleNext = () => {
    scrollToTop();
    if (step === 'role') goStep('map');
    else if (step === 'map') goStep('difficulty');
    else onStartShift();
  };

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 z-20 flex items-start sm:items-center justify-center p-2.5 sm:p-4 overflow-y-auto bg-[#0b1117]/70"
    >
      <div className="w-full max-w-6xl bg-[#111922]/96 border-2 border-[#465f77] shadow-2xl my-auto flex flex-col">
        {/* Top Bar: Stepper + Utility Controls */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[#2b3c4d] bg-[#0d141c]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={handleBack}
              className="px-3 py-2 text-xs font-bold uppercase tracking-wider bg-[#1a2531] hover:bg-[#243344] border border-[#465f77] text-[#dce7f2] cursor-pointer shrink-0"
            >
              {step === 'role' ? '← Welcome' : step === 'map' ? '← Role' : '← Map'}
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5a623]">
                SHIFT PREPARATION · STEP {stepIdx + 1} OF 3
              </div>
              <h1 className="font-display text-base sm:text-xl font-bold tracking-wide text-[#f2f7fc] leading-tight truncate">
                {step === 'role'
                  ? 'CHOOSE YOUR ROLE'
                  : step === 'map'
                    ? 'CHOOSE PROCESS FACILITY (ALL 7 MAPS)'
                    : 'LOADOUT, SHIFT EVENTS & DIFFICULTY'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1 bg-[#141f2a] border border-[#f5a623]/75 text-right">
              <div className="text-[9px] uppercase tracking-widest text-[#8ea5ba]">CREDITS</div>
              <div className="font-mono-num text-sm font-black text-[#f5a623]">{ap} CR</div>
            </div>
            <button
              onClick={onOpenTutorial}
              className="px-3 py-2 text-xs font-bold uppercase tracking-wider bg-[#162936] hover:bg-[#1e3a4c] border border-[#5ce1e6] text-[#c7fbff] cursor-pointer"
            >
              Controls
            </button>
            <div
              className="inline-flex items-stretch border border-[#364a5e] bg-[#121b24]"
              role="group"
              aria-label="Graphics quality preset"
            >
              <span className="px-2 py-2 text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#8ea5ba] border-r border-[#2b3c4d] flex items-center">
                GFX
              </span>
              {(
                [
                  { id: 'low', label: 'LOW' },
                  { id: 'medium', label: 'MED' },
                  { id: 'high', label: 'HIGH' },
                ] as Array<{ id: GraphicsQuality; label: string }>
              ).map((opt) => {
                const active = (config.graphicsQuality ?? 'medium') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeGraphicsQuality(opt.id)}
                    className={`px-2 py-2 text-[11px] font-mono-num font-bold uppercase cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1a3342] text-[#7bf0f5]'
                        : 'bg-transparent text-[#8ea5ba] hover:text-[#dce7f2] hover:bg-[#1a2531]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onToggleShowFps}
              className={`px-2.5 py-2 text-xs font-mono-num font-bold uppercase border cursor-pointer ${
                config.showFps
                  ? 'bg-[#142b21] border-[#39e58c] text-[#a3ffd0]'
                  : 'bg-[#18222d] border-[#364a5e] text-[#8ea5ba]'
              }`}
            >
              FPS: {config.showFps ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={onToggleTouch}
              className={`px-2.5 py-2 text-xs font-bold uppercase border cursor-pointer ${
                touchControls
                  ? 'bg-[#152e36] border-[#5ce1e6] text-[#c7fbff]'
                  : 'bg-[#18222d] border-[#364a5e] text-[#8ea5ba]'
              }`}
            >
              Touch: {touchControls ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={onToggleCrt}
              className={`hidden sm:inline-flex px-2.5 py-2 text-xs font-bold uppercase border cursor-pointer ${
                config.crtOn
                  ? 'bg-[#142b21] border-[#39e58c] text-[#a3ffd0]'
                  : 'bg-[#18222d] border-[#364a5e] text-[#8ea5ba]'
              }`}
            >
              CRT: {config.crtOn ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={onToggleMusic}
              className={`hidden sm:inline-flex px-2.5 py-2 text-xs font-bold uppercase border cursor-pointer ${
                !musicMuted && !muted
                  ? 'bg-[#1b2636] border-[#f5a623] text-[#ffe0a3]'
                  : 'bg-[#18222d] border-[#364a5e] text-[#8ea5ba]'
              }`}
            >
              Music: {!musicMuted && !muted ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={onToggleMute}
              className={`hidden sm:inline-flex px-2.5 py-2 text-xs font-bold uppercase border cursor-pointer ${
                !muted
                  ? 'bg-[#18222d] border-[#364a5e] text-[#dce7f2]'
                  : 'bg-[#331618] border-[#ff4d4f] text-[#ffb8b9]'
              }`}
            >
              SFX: {muted ? 'OFF' : 'ON'}
            </button>
          </div>
        </header>

        {/* Interactive 3-Page Stepper Bar */}
        <nav
          aria-label="Shift setup steps"
          className="grid grid-cols-3 border-b border-[#2b3c4d] bg-[#0a1017]"
        >
          {STEPS.map((s, idx) => {
            const active = s.id === step;
            const completed = idx < stepIdx;
            return (
              <button
                key={s.id}
                onClick={() => goStep(s.id)}
                className={`py-2.5 px-3 text-left sm:text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  active
                    ? 'border-[#f5a623] bg-[#162330] text-[#f4f8fc]'
                    : completed
                      ? 'border-[#39e58c]/70 bg-[#0d1620] text-[#b4e8cc] hover:bg-[#13202c]'
                      : 'border-transparent text-[#869cb1] hover:text-[#d0dfec] hover:bg-[#111b26]'
                }`}
              >
                <span
                  className={`font-mono-num text-[11px] font-black ${
                    active ? 'text-[#f5a623]' : completed ? 'text-[#39e58c]' : 'text-[#6c8296]'
                  }`}
                >
                  {s.num}
                </span>
                <span className="font-display text-[11px] sm:text-xs font-bold uppercase tracking-wider truncate">
                  {s.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* ==================== STEP 1: CHOOSE ROLE ==================== */}
        {step === 'role' && (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs sm:text-sm text-[#b2c4d6]">
                Select which side of the 5v1 industrial safety inspection you want to command.
              </p>
              <span className="font-mono-num text-xs uppercase text-[#f5a623]">
                ACTIVE: {config.role === 'hider' ? 'HIDER SQUAD (5v1)' : 'HSE SEEKER (1v5)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Hider Squad Card */}
              <button
                onClick={() => selectRole('hider')}
                className={`p-5 text-left border-2 transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                  config.role === 'hider'
                    ? 'bg-[#10281e] border-[#39e58c] text-white'
                    : 'bg-[#0d151d] hover:bg-[#15202b] border-[#2e4052] text-[#a5b9cc]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#253a34]">
                    <div>
                      <div className="text-[10px] font-mono-num uppercase tracking-[0.18em] text-[#7be0ab]">
                        5 OPERATORS VS. 1 INSPECTOR
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#39e58c] mt-0.5">
                        HIDER SQUAD
                      </h2>
                    </div>
                    <span className="font-mono-num text-xs font-bold uppercase text-[#c4ffe0]">
                      3rd / 1st Cam
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#c4d5e4] mt-3 leading-relaxed">
                    Evade the HSE Inspector alongside 4 AI engineering teammates until the 02:30
                    shift clock runs out. Use hiding vessels, elevated catwalks, steam valves, and
                    SCADA decoys to break line of sight.
                  </p>

                  <ul className="mt-4 space-y-2 text-xs text-[#a9c2d6]">
                    <li className="flex items-start gap-2">
                      <span className="font-mono-num font-bold text-[#39e58c]">+</span>
                      <span>
                        <strong className="text-[#eef5fb]">Close-Range Stun ([F]):</strong> Stun the
                        Seeker within 3.5m for 3.5s—freezing movement, sight, and Lock-On (2:00 CD).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-mono-num font-bold text-[#39e58c]">+</span>
                      <span>
                        <strong className="text-[#eef5fb]">10s Grace &amp; Final-30s Ping:</strong>{' '}
                        10s opening scatter, but all surviving Hiders ping on Seeker radar for 5s at
                        00:30.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-mono-num font-bold text-[#39e58c]">+</span>
                      <span>
                        <strong className="text-[#eef5fb]">Spectate or Take Control:</strong> Direct
                        tags eliminate you (+25% Alert); spectate or jump into a surviving ally.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#243832] flex items-center justify-between text-xs font-display font-bold uppercase tracking-wider">
                  <span className={config.role === 'hider' ? 'text-[#39e58c]' : 'text-[#7e95aa]'}>
                    {config.role === 'hider' ? 'SELECTED ROLE' : 'CLICK TO SELECT'}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#9be8be]">GOAL: SURVIVE 02:30</span>
                </div>
              </button>

              {/* HSE Seeker Card */}
              <button
                onClick={() => selectRole('seeker')}
                className={`p-5 text-left border-2 transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                  config.role === 'seeker'
                    ? 'bg-[#2c1f0e] border-[#f5a623] text-white'
                    : 'bg-[#0d151d] hover:bg-[#15202b] border-[#2e4052] text-[#a5b9cc]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#403220]">
                    <div>
                      <div className="text-[10px] font-mono-num uppercase tracking-[0.18em] text-[#f7be5e]">
                        1 INSPECTOR VS. 5 OPERATORS
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f5a623] mt-0.5">
                        HSE SEEKER
                      </h2>
                    </div>
                    <span className="font-mono-num text-xs font-bold uppercase text-[#ffe0a3]">
                      1st-Person
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#c4d5e4] mt-3 leading-relaxed">
                    Hunt down all 5 Hiders across two-floor industrial plants. Run Thermal Pulses
                    and DCS Zone Scans to reveal concealed suspects, knock hiding vessels, and tag
                    hiders directly to eliminate them.
                  </p>

                  <ul className="mt-4 space-y-2 text-xs text-[#a9c2d6]">
                    <li className="flex items-start gap-2">
                      <span className="font-mono-num font-bold text-[#f5a623]">+</span>
                      <span>
                        <strong className="text-[#eef5fb]">Camera Lock-On (Up to 1.5×):</strong> Any
                        Hider visible in camera charges the 5s bar—scaling up to 1.5× at close range.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-mono-num font-bold text-[#f5a623]">+</span>
                      <span>
                        <strong className="text-[#eef5fb]">Final-30s Boost &amp; 5s Radar Ping:</strong>{' '}
                        At 00:30, gain +15% speed and see every alive Hider on your minimap for 5s.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-mono-num font-bold text-[#f5a623]">+</span>
                      <span>
                        <strong className="text-[#eef5fb]">Instant Tag &amp; Vessel Flushes:</strong>{' '}
                        Tags eliminate (+25% Alert, zero CD); vessel knocks flush Hiders Revealed.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#3e301e] flex items-center justify-between text-xs font-display font-bold uppercase tracking-wider">
                  <span className={config.role === 'seeker' ? 'text-[#f5a623]' : 'text-[#7e95aa]'}>
                    {config.role === 'seeker' ? 'SELECTED ROLE' : 'CLICK TO SELECT'}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#ffd896]">
                    GOAL: 100% ALERT OR ELIMINATE ALL 5
                  </span>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ==================== STEP 2: CHOOSE MAP (ALL 7 ON ONE PAGE) ==================== */}
        {step === 'map' && (
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs sm:text-sm text-[#b2c4d6]">
                Click a facility to select it or hover to preview its live 3D environment behind this panel.
              </p>
              <span className="font-mono-num text-xs uppercase text-[#f5a623]">
                SELECTED: {activeMapMeta.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {MAP_CATALOG.map((m) => {
                const active = config.mapId === m.id;
                const thumbUrl = mapThumbnails[m.id];
                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onUpdateConfig({ mapId: m.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onUpdateConfig({ mapId: m.id });
                      }
                    }}
                    onMouseEnter={() => {
                      SFX.uiHover();
                      onHoverMap(m.id);
                    }}
                    onMouseLeave={() => onHoverMap(null)}
                    className={`group text-left border-2 transition-colors cursor-pointer flex flex-col overflow-hidden ${
                      active
                        ? 'bg-[#1b2b3b] border-[#f5a623] text-white'
                        : 'bg-[#0d141c] hover:bg-[#14202c] border-[#2c3f52] hover:border-[#53708c] text-[#b4c7d9]'
                    }`}
                  >
                    {/* 16:9 Live 3D Snapshot Thumbnail */}
                    <div
                      className="relative w-full aspect-video overflow-hidden border-b border-[#253647]"
                      style={{ background: m.fallbackBg }}
                    >
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={`${m.label} live 3D facility snapshot`}
                          className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center px-3 text-center bg-[#0c141c]/45">
                          <span className="font-mono-num text-[10px] uppercase tracking-widest text-[#d4e5f5]">
                            CAPTURING 3D SNAPSHOT
                          </span>
                          <span className="font-display text-xs font-bold text-[#f5a623] mt-0.5">
                            {m.shortLabel}
                          </span>
                        </div>
                      )}

                      {/* Minimal corner state marker (clean sharp industrial frame, no rounded pills) */}
                      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-[#0b1117]/88 border border-[#3b5268] font-mono-num text-[9px] font-bold uppercase tracking-wider text-[#cfe1f2]">
                        {m.category === 'heavy'
                          ? 'HEAVY PROCESS'
                          : m.category === 'food'
                            ? 'FOOD & FARM'
                            : 'CUSTOM'}
                      </div>
                      {active && (
                        <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-[#f5a623] text-[#0d1218] font-mono-num text-[9px] font-black uppercase tracking-wider">
                          SELECTED
                        </div>
                      )}
                    </div>

                    {/* Facility Info & Perks */}
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="font-display text-sm font-bold leading-snug text-[#f2f7fc]">
                          {m.label}
                        </div>
                        <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#8ba4ba] mt-0.5">
                          {m.themeLabel}
                        </div>

                        <ul className="mt-2 space-y-1">
                          {m.perks.map((perk) => (
                            <li
                              key={perk}
                              className="text-[11px] leading-snug text-[#b9cde0] flex items-start gap-1.5"
                            >
                              <span className="text-[#5ce1e6] font-mono-num font-bold shrink-0">›</span>
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {m.id === 'custom' && (
                        <div className="space-y-1.5 mt-1" onClick={(e) => e.stopPropagation()}>
                          {progress.savedCustomMaps.length > 0 && (
                            <select
                              aria-label="Select saved 64x64 custom facility"
                              value={progress.activeCustomMapId ?? ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  onSelectCustomSlot(e.target.value);
                                  onUpdateConfig({ mapId: 'custom' });
                                }
                              }}
                              className="w-full py-1 px-2 text-[11px] font-mono-num bg-[#0c141d] border border-[#3a5269] text-[#dce8f5] cursor-pointer"
                            >
                              {progress.savedCustomMaps.map((slot) => (
                                <option key={slot.id} value={slot.id}>
                                  {slot.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEditor();
                            }}
                            className="w-full py-1.5 px-2 text-[10px] font-display font-bold uppercase tracking-wider bg-[#152836] hover:bg-[#1e3a4e] border border-[#5ce1e6] text-[#c7fbff] cursor-pointer"
                          >
                            Open 64×64 Level Editor →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== STEP 3: CHOOSE DIFFICULTY ==================== */}
        {step === 'difficulty' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-6">
            {/* Left (7 cols): Difficulty Cards + Shift Summary */}
            <div className="lg:col-span-7 space-y-5">
              <section>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
                  <h2 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#9ab0c4]">
                    Inspection Difficulty Tier
                  </h2>
                  <span className="font-mono-num text-xs text-[#f5a623]">
                    {DIFFS[config.diff].summary}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['trainee', 'operator', 'chief'] as DifficultyId[]).map((dId) => {
                    const d = DIFFS[dId];
                    const active = config.diff === dId;
                    const fovDeg = Math.round((d.fovHalfAngle * 2 * 180) / Math.PI);
                    return (
                      <button
                        key={dId}
                        onClick={() => onUpdateConfig({ diff: dId })}
                        className={`p-4 text-left border-2 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                          active
                            ? 'bg-[#1a2c3d] border-[#5ce1e6] text-white'
                            : 'bg-[#0d141c] hover:bg-[#15202b] border-[#2e4052] text-[#a5b9cc]'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-display text-sm sm:text-base font-bold text-[#f2f7fc] leading-tight">
                                {d.label}
                              </div>
                              <div className="mt-0.5 font-mono-num text-[11px] text-[#9fb5c9]">
                                {d.tierTag} <span aria-hidden="true">·</span>{' '}
                                <span className="text-[#5ce1e6] font-bold">{d.aiLevel.toFixed(1)}× AI</span>
                              </div>
                            </div>
                            <span className="font-mono-num text-xs font-black text-[#f5a623] shrink-0">
                              +{d.winAP} CR
                            </span>
                          </div>
                          <div className="mt-3 space-y-1.5 font-mono-num text-[11px] text-[#9fb5c9]">
                            <div className="flex justify-between">
                              <span>AI Level</span>
                              <span className="text-[#5ce1e6] font-bold">{d.aiLevel.toFixed(1)}×</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Run Speed</span>
                              <span className="text-[#e3effa]">{d.aiSpeed.toFixed(2)}×</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Sight Cone</span>
                              <span className="text-[#e3effa]">
                                {d.fovRange}m · {fovDeg}°
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Alert Fill / Decay</span>
                              <span className="text-[#e3effa]">
                                {d.fillRate}% / {d.decayRate}%
                              </span>
                            </div>
                          </div>
                        </div>
                        <div
                          className={`pt-2 border-t border-[#26384a] text-[10px] font-display font-bold uppercase tracking-wider ${
                            active ? 'text-[#5ce1e6]' : 'text-[#738a9e]'
                          }`}
                        >
                          {active ? 'ACTIVE TIER' : 'SELECT TIER'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Pre-Shift Tactical Perk Loadout (1 Active [G] + 1 Passive) & Dynamic Shift Events */}
              <section className="bg-[#0c131b] border border-[#2d3f52] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#f5a623]">
                      Pre-Shift Tactical Loadout
                    </h3>
                    <div className="text-[11px] text-[#8fa6bc]">
                      Equip 1 Active Perk ([G]) and 1 Passive Perk. Unlock more with Shift Credits.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLocker('perks')}
                    className="px-2.5 py-1.5 text-[11px] font-display font-bold uppercase tracking-wider bg-[#1a2936] hover:bg-[#24384a] border border-[#f5a623] text-[#ffd894] cursor-pointer"
                  >
                    Perk Armory ({progress.unlockedPerks.length}/{ACTIVE_PERKS.length + PASSIVE_PERKS.length}) →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Active Perk Slot */}
                  <div className="bg-[#111a24] border border-[#2a3c4e] p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[10px] font-bold uppercase tracking-widest text-[#5ce1e6]">
                        ACTIVE PERK · KEY [G]
                      </span>
                      <span className="font-mono-num text-[10px] text-[#8ea5ba]">
                        {getActivePerkSpec(config.activePerk).cooldown ?? 35}s CD
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ACTIVE_PERKS.map((perk) => {
                        const unlocked = progress.unlockedPerks.includes(perk.id);
                        const equipped = config.activePerk === perk.id;
                        return (
                          <button
                            key={perk.id}
                            type="button"
                            onClick={() => {
                              if (unlocked) onEquipActivePerk(perk.id as ActivePerkId);
                              else onOpenLocker('perks');
                            }}
                            title={perk.desc}
                            className={`px-2 py-1.5 text-left border text-[11px] transition-colors cursor-pointer ${
                              equipped
                                ? 'bg-[#142e38] border-[#5ce1e6] text-white'
                                : unlocked
                                  ? 'bg-[#0e1620] hover:bg-[#162330] border-[#35495d] text-[#c2d4e5]'
                                  : 'bg-[#0b1017] hover:bg-[#171c24] border-[#263340] text-[#788fa4]'
                            }`}
                          >
                            <div className="font-bold leading-tight truncate">{perk.name}</div>
                            <div className="font-mono-num text-[9px] uppercase mt-0.5 text-[#8ea5ba]">
                              {equipped ? 'EQUIPPED' : unlocked ? 'READY' : `LOCKED · ${perk.cost} CR`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[11px] text-[#a7bed2] leading-snug">
                      {getActivePerkSpec(config.activePerk).desc}
                    </div>
                  </div>

                  {/* Passive Perk Slot */}
                  <div className="bg-[#111a24] border border-[#2a3c4e] p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[10px] font-bold uppercase tracking-widest text-[#39e58c]">
                        PASSIVE PERK · ALWAYS ON
                      </span>
                      <span className="font-mono-num text-[10px] text-[#8ea5ba]">PASSIVE</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PASSIVE_PERKS.map((perk) => {
                        const unlocked = progress.unlockedPerks.includes(perk.id);
                        const equipped = config.passivePerk === perk.id;
                        return (
                          <button
                            key={perk.id}
                            type="button"
                            onClick={() => {
                              if (unlocked) onEquipPassivePerk(perk.id as PassivePerkId);
                              else onOpenLocker('perks');
                            }}
                            title={perk.desc}
                            className={`px-2 py-1.5 text-left border text-[11px] transition-colors cursor-pointer ${
                              equipped
                                ? 'bg-[#112a1f] border-[#39e58c] text-white'
                                : unlocked
                                  ? 'bg-[#0e1620] hover:bg-[#162330] border-[#35495d] text-[#c2d4e5]'
                                  : 'bg-[#0b1017] hover:bg-[#171c24] border-[#263340] text-[#788fa4]'
                            }`}
                          >
                            <div className="font-bold leading-tight truncate">{perk.name}</div>
                            <div className="font-mono-num text-[9px] uppercase mt-0.5 text-[#8ea5ba]">
                              {equipped ? 'EQUIPPED' : unlocked ? 'READY' : `LOCKED · ${perk.cost} CR`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[11px] text-[#a7bed2] leading-snug">
                      {getPassivePerkSpec(config.passivePerk).desc}
                    </div>
                  </div>
                </div>

                {/* Dynamic Shift Events Toggle */}
                <div className="pt-2.5 border-t border-[#223242] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-display font-bold uppercase tracking-wider text-[#eef5fb]">
                      Dynamic Shift Events
                    </div>
                    <div className="text-[11px] text-[#95acc1]">
                      Periodic Toxic Gas Leaks, Steam Pressure Blowouts &amp; Power Brownouts that alter visibility and AI.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ shiftEvents: !config.shiftEvents })}
                    className={`px-3.5 py-2 text-xs font-display font-bold uppercase tracking-wider border-2 cursor-pointer shrink-0 ${
                      config.shiftEvents
                        ? 'bg-[#1f2c14] border-[#a3e635] text-[#dcfca2]'
                        : 'bg-[#18222d] border-[#3c5064] text-[#90a6bb]'
                    }`}
                  >
                    Shift Events: {config.shiftEvents ? 'ON' : 'OFF'}
                  </button>
                </div>
              </section>

              {/* Shift Dispatch Summary Card */}
              <section className="bg-[#0c131b] border border-[#2d3f52] p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#9ab0c4]">
                    Shift Dispatch Summary
                  </h3>
                  <span className="font-mono-num text-[11px] text-[#8fa6bc]">
                    64×64 · 2 FLOORS · 02:30
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div
                    className="sm:col-span-5 aspect-video border border-[#3a5066] overflow-hidden"
                    style={{ background: activeMapMeta.fallbackBg }}
                  >
                    {mapThumbnails[config.mapId] ? (
                      <img
                        src={mapThumbnails[config.mapId]}
                        alt={activeMapMeta.label}
                        className="w-full h-full object-cover block"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-mono-num text-[#c6d8e8]">
                        {activeMapMeta.shortLabel}
                      </div>
                    )}
                  </div>
                  <div className="sm:col-span-7 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2 border-b border-[#1d2c3b] pb-1">
                      <span className="text-[#88a0b5] uppercase text-[10px] font-bold">Role</span>
                      <span
                        className={`font-display font-bold ${
                          config.role === 'hider' ? 'text-[#39e58c]' : 'text-[#f5a623]'
                        }`}
                      >
                        {config.role === 'hider' ? 'Hider Squad (5v1)' : 'HSE Seeker (1v5)'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-[#1d2c3b] pb-1">
                      <span className="text-[#88a0b5] uppercase text-[10px] font-bold">Facility</span>
                      <span className="font-display font-bold text-[#eef5fb] truncate">
                        {config.mapId === 'custom' ? progress.customMap.name : activeMapMeta.label}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-[#1d2c3b] pb-1">
                      <span className="text-[#88a0b5] uppercase text-[10px] font-bold">
                        Difficulty
                      </span>
                      <span className="font-mono-num font-bold text-[#5ce1e6]">
                        {DIFFS[config.diff].label} (+{DIFFS[config.diff].winAP} CR Win)
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-[#1d2c3b] pb-1">
                      <span className="text-[#88a0b5] uppercase text-[10px] font-bold">Loadout</span>
                      <span className="font-mono-num font-bold text-[#e5f1fb] truncate">
                        {getActivePerkSpec(config.activePerk).name} + {getPassivePerkSpec(config.passivePerk).name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9eb4c8] pt-0.5">
                      Events: <strong className={config.shiftEvents ? 'text-[#a3e635]' : 'text-[#8ea5ba]'}>{config.shiftEvents ? 'ACTIVE' : 'OFF'}</strong> · Earn Shift Credits every run
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* Right (5 cols): Compact Field Guide */}
            <aside className="lg:col-span-5 bg-[#0c131b] border border-[#2d3f52] flex flex-col">
              <div className="grid grid-cols-3 border-b border-[#2d3f52] bg-[#0a1017]">
                {(
                  [
                    { id: 'rules', label: 'Shift Rules' },
                    { id: 'units', label: 'Process Units' },
                    { id: 'terrain', label: 'Floors & Ponds' },
                  ] as Array<{ id: GuideTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setGuideTab(t.id);
                      SFX.unlock();
                      SFX.uiClick();
                    }}
                    className={`py-2.5 px-2 text-[11px] font-display font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                      guideTab === t.id
                        ? 'border-[#f5a623] bg-[#14202c] text-[#f4f8fc]'
                        : 'border-transparent text-[#869cb1] hover:text-[#d0dfec]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="p-3.5 space-y-2.5 flex-1">
                {guideTab === 'rules' &&
                  SHIFT_RULES_GUIDE.map((entry) => (
                    <div
                      key={entry.title}
                      className="p-2.5 bg-[#111b25] border border-[#253647]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 shrink-0"
                          style={{ backgroundColor: entry.accent }}
                        />
                        <div className="text-xs font-bold text-[#eef4fa]">{entry.title}</div>
                      </div>
                      <p className="text-[11px] text-[#9bb1c6] mt-1 leading-relaxed">
                        {entry.detail}
                      </p>
                    </div>
                  ))}

                {guideTab === 'units' &&
                  activeLegend.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-start gap-3 p-2 bg-[#111b25] border border-[#253647]"
                    >
                      {previewUrls[item.tile] ? (
                        <img
                          src={previewUrls[item.tile]}
                          alt={item.name}
                          className="w-9 h-9 border border-[#445c73] shrink-0"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <div className="w-9 h-9 bg-[#1b2938] border border-[#445c73] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#eef4fa] leading-tight">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#95abc0] mt-0.5 leading-snug">
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  ))}

                {guideTab === 'terrain' &&
                  FLOORS_PONDS_GUIDE.map((entry) => (
                    <div
                      key={entry.title}
                      className="p-2.5 bg-[#111b25] border border-[#253647]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 shrink-0"
                          style={{ backgroundColor: entry.accent }}
                        />
                        <div className="text-xs font-bold text-[#eef4fa]">{entry.title}</div>
                      </div>
                      <p className="text-[11px] text-[#9bb1c6] mt-1 leading-relaxed">
                        {entry.detail}
                      </p>
                    </div>
                  ))}
              </div>
            </aside>
          </div>
        )}

        {/* Wizard Action Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-[#2b3c4d] bg-[#0d141c]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onOpenLocker('perks')}
              className="px-4 py-2.5 text-xs font-display font-bold uppercase tracking-wider bg-[#1a2734] hover:bg-[#233445] border-2 border-[#f5a623] text-[#ffe1a3] cursor-pointer"
            >
              Locker &amp; Perks
            </button>
            <button
              onClick={onOpenEditor}
              className="px-4 py-2.5 text-xs font-display font-bold uppercase tracking-wider bg-[#1a2734] hover:bg-[#233445] border-2 border-[#4d6780] text-[#e6eff7] cursor-pointer"
            >
              64×64 Level Editor
            </button>
          </div>

          <button
            onClick={handleNext}
            className="mc-btn mc-btn-primary px-8 py-3 text-sm sm:text-base font-display font-bold tracking-[0.12em] w-full sm:w-auto"
          >
            {step === 'role'
              ? 'Next: Choose Map →'
              : step === 'map'
                ? 'Next: Loadout & Tier →'
                : 'Start Shift →'}
          </button>
        </footer>
      </div>
    </div>
  );
};
