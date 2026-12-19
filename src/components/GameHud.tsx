import React from 'react';
import { SFX } from '../game/audio';
import {
  ENDGAME_BOOST_TIME,
  GameState,
  getActivePerkSpec,
  HudSnapshot,
  ShiftConfig,
  STUN_COOLDOWN,
  STUN_DURATION,
  STUN_RANGE,
} from '../game/types';
import { formatTimer } from './uiData';

interface DpadState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

interface GameHudProps {
  gameState: GameState;
  config: ShiftConfig;
  hud: HudSnapshot;
  muted: boolean;
  touchControls: boolean;
  minimapOpen: boolean;
  minimapFull: boolean;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  dpadContainerRef: React.RefObject<HTMLDivElement | null>;
  dpadActive: DpadState;
  onToggleMinimap: () => void;
  onToggleMinimapFull: () => void;
  onCycleCamera: () => void;
  onAdjustZoom: (delta: number) => void;
  onToggleTouch: () => void;
  onToggleCrt: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onInteract: () => void;
  onJump: () => void;
  onSprintHeld: (held: boolean) => void;
  onTriggerPulse: () => void;
  onTriggerStun: () => void;
  onTriggerPerk: () => void;
  onCycleSpectate: (delta: number) => void;
  onTakeControl: () => void;
  onDpadPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDpadPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDpadPointerEnd: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  gameState,
  config,
  hud,
  muted,
  touchControls,
  minimapOpen,
  minimapFull,
  minimapCanvasRef,
  dpadContainerRef,
  dpadActive,
  onToggleMinimap,
  onToggleMinimapFull,
  onCycleCamera,
  onAdjustZoom,
  onToggleTouch,
  onToggleCrt,
  onToggleMute,
  onTogglePause,
  onInteract,
  onJump,
  onSprintHeld,
  onTriggerPulse,
  onTriggerStun,
  onTriggerPerk,
  onCycleSpectate,
  onTakeControl,
  onDpadPointerDown,
  onDpadPointerMove,
  onDpadPointerEnd,
}) => {
  const isPlaying = gameState === 'PLAYING';
  const isWarning = hud.shiftTimer <= ENDGAME_BOOST_TIME && hud.shiftTimer > 0 && isPlaying;
  const isEndgameReveal = hud.endgameRevealTimer > 0 && isPlaying;
  const isSeekerStunned = hud.seekerStunTimer > 0 && isPlaying;
  const isGrace = hud.graceTimer > 0 && isPlaying;
  const isSeekerMoveLocked = config.role === 'seeker' && (isGrace || isSeekerStunned);
  const stunWhiteOpacity = isSeekerStunned
    ? Math.max(0, Math.min(1, hud.seekerStunTimer / STUN_DURATION))
    : 0;
  const meterColor =
    hud.meter >= 75 ? '#ff4d4f' : hud.meter >= 45 ? '#f5a623' : '#39e58c';

  return (
    <>
      {/* Seeker Stunned Full-Viewport Whiteout Flash (Peak solid white -> smooth monotonic fade over 3.5s) */}
      {isSeekerStunned && config.role === 'seeker' && (
        <div
          className="pointer-events-none fixed inset-0 z-[15] bg-white transition-opacity duration-75 ease-linear"
          style={{ opacity: stunWhiteOpacity }}
        />
      )}

      {/* Toxic Gas Leak Respirator Haze Vignette (no backdrop-blur over WebGL) */}
      {isPlaying && hud.inToxicGas && (
        <div
          className="pointer-events-none fixed inset-0 z-[11]"
          style={{
            background:
              'radial-gradient(circle at center, rgba(132, 230, 53, 0.08) 32%, rgba(28, 72, 16, 0.52) 100%)',
            boxShadow: 'inset 0 0 68px rgba(163, 230, 53, 0.35)',
          }}
        />
      )}

      {/* Power Brownout Emergency Amber Perimeter Cue */}
      {isPlaying && hud.inPowerBrownout && !hud.inToxicGas && (
        <div
          className="pointer-events-none fixed inset-0 z-[11]"
          style={{
            boxShadow: 'inset 0 0 72px rgba(245, 166, 35, 0.16)',
          }}
        />
      )}

      {/* 1st-Person Diegetic Vessel Hiding Viewport Slit */}
      {isPlaying && hud.cameraMode === 'first' && hud.isHidden && (
        <div className="pointer-events-none fixed inset-0 z-10 hiding-slit-overlay flex flex-col justify-between items-center py-20 px-6">
          <div className="bg-[#0e141b] border-2 border-[#39e58c] px-4 py-1.5 text-xs font-display font-bold tracking-widest uppercase text-[#c4ffe0] text-center">
            CONCEALED INSIDE VESSEL — {touchControls ? 'TAP EXIT' : 'PRESS [R] TO EXIT'}
          </div>
          {hud.hiddenInChiller && (
            <div className="bg-[#102330] border-2 border-[#5ce1e6] px-4 py-2 w-72">
              <div className="flex justify-between text-xs font-bold text-[#d6fbff] mb-1">
                <span>SHIVERING ({hud.coldVesselName || 'BLAST CHILLER'})</span>
                <span className="font-mono-num">{Math.round(hud.shiverFrac * 100)}%</span>
              </div>
              <div className="h-2.5 bg-[#08131a] border border-[#2c5e6e]">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.min(100, Math.round(hud.shiverFrac * 100))}%`,
                    backgroundColor: hud.shiverFrac > 0.72 ? '#ff4d4f' : '#5ce1e6',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Center Crosshair & Contextual Look Prompt */}
      {isPlaying && !hud.playerEliminated && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center">
          <div className="relative w-5 h-5">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-5 bg-[#dde7f0]/80" />
            <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-5 bg-[#dde7f0]/80" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-[#f5a623]" />
          </div>
          {hud.hoverTag && (
            <div className="mt-4 bg-[#101821] border-2 border-[#f5a623] px-3 py-1 text-xs font-display font-bold tracking-wider uppercase text-[#ffe4b3]">
              {touchControls ? hud.hoverTag.replace('[R] ', 'TAP: ') : hud.hoverTag}
            </div>
          )}
          {!hud.pointerLocked && !touchControls && (
            <div className="mt-3 hidden sm:block bg-[#101821]/90 border border-[#36495c] px-3 py-1 text-[11px] text-[#9bb0c4]">
              Click viewport for mouse look · [Space] Jump · [Shift] Sprint · [G] Perk
              {config.role === 'hider' ? ' · [V] 1st/3rd · Scroll Zoom' : ''} · [M] Map · [Esc] Pause
            </div>
          )}
        </div>
      )}

      {/* Compact Top Telemetry Strip */}
      <header className="fixed top-0 left-0 right-0 z-20 bg-[#111922]/95 border-b-2 border-[#36495c] px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div
            className={`px-2 sm:px-3 py-1 border-2 font-mono-num font-bold text-sm sm:text-lg tracking-wider shrink-0 ${
              isWarning
                ? 'timer-warn text-white'
                : isGrace
                  ? 'bg-[#0e261b] border-[#39e58c] text-[#39e58c]'
                  : 'bg-[#0d1218] border-[#536e88] text-[#dde7f0]'
            }`}
          >
            {formatTimer(hud.shiftTimer)}
          </div>

          {/* Unified Facility Alert Bar */}
          <div className="w-24 sm:w-40 md:w-48 shrink-0">
            <div className="flex justify-between text-[10px] sm:text-[11px] font-bold tracking-wider uppercase mb-0.5">
              <span className="text-[#8fa4b8] truncate">ALERT</span>
              <span className="font-mono-num" style={{ color: meterColor }}>
                {hud.meter}%
              </span>
            </div>
            <div className="h-2.5 sm:h-3 bg-[#0a0f14] border border-[#36495c]">
              <div
                className="h-full transition-all duration-75"
                style={{ width: `${Math.min(100, hud.meter)}%`, backgroundColor: meterColor }}
              />
            </div>
          </div>

          {/* Stamina Bar */}
          <div className="w-18 sm:w-28 shrink-0">
            <div className="flex justify-between text-[10px] sm:text-[11px] font-bold tracking-wider uppercase mb-0.5">
              <span className="text-[#8fa4b8]">STAM</span>
              <span className="font-mono-num text-[#5ce1e6]">{hud.stamina}%</span>
            </div>
            <div className="h-2.5 sm:h-3 bg-[#0a0f14] border border-[#36495c]">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, hud.stamina)}%`,
                  backgroundColor: hud.sprintingNow ? '#f5a623' : '#5ce1e6',
                }}
              />
            </div>
          </div>

          {/* Surviving Hiders Counter */}
          <div className="px-2 py-0.5 bg-[#0d1218] border border-[#36495c] text-center shrink-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#8fa4b8]">HIDERS</div>
            <div
              className={`font-mono-num text-xs sm:text-sm font-black leading-tight ${
                hud.aliveHiders <= 1
                  ? 'text-[#ff4d4f]'
                  : hud.aliveHiders <= 2
                    ? 'text-[#f5a623]'
                    : 'text-[#39e58c]'
              }`}
            >
              {hud.aliveHiders}/{hud.totalHiders}
            </div>
          </div>

          {/* Role, Floor Level & Zone */}
          <div className="hidden lg:flex items-center gap-2 border-l border-[#36495c] pl-3 text-xs uppercase tracking-wider text-[#9bb0c4] truncate">
            <span className="font-display font-bold text-[#f5a623] shrink-0">
              {config.role === 'hider' ? 'HIDER 5v1' : 'SEEKER 1v5'}
            </span>
            <span>·</span>
            <span
              className={`font-mono-num font-bold shrink-0 ${
                hud.playerFloor >= 2
                  ? 'text-[#f5a623]'
                  : hud.playerFloor === 1
                    ? 'text-[#5ce1e6]'
                    : 'text-[#c4ffe0]'
              }`}
            >
              {hud.playerFloor >= 2
                ? `F${hud.playerFloor} TOWER`
                : hud.playerFloor === 1
                  ? 'F1 CATWALK'
                  : 'F0 GROUND'}
            </span>
            {hud.zoneLabel && (
              <>
                <span>·</span>
                <span className="text-[#dde7f0] truncate">{hud.zoneLabel}</span>
              </>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={onToggleMinimap}
            className={`px-2 py-1.5 min-h-[38px] text-[11px] sm:text-xs font-bold border-2 cursor-pointer whitespace-nowrap ${
              minimapOpen
                ? 'bg-[#173036] border-[#5ce1e6] text-[#c4fbff]'
                : 'bg-[#1a2530] border-[#36495c] text-[#8fa4b8]'
            }`}
            title="Toggle Plant Minimap (M)"
          >
            <span className="hidden sm:inline">[M] </span>MAP
          </button>
          {config.role === 'hider' && (
            <button
              onClick={onCycleCamera}
              className="px-2 sm:px-2.5 py-1.5 min-h-[38px] text-[11px] sm:text-xs font-bold uppercase tracking-wider bg-[#1d2b38] hover:bg-[#27394a] border-2 border-[#f5a623] text-[#ffd58a] cursor-pointer whitespace-nowrap"
              title="Toggle 1st-Person / 3rd-Person (V or F5)"
            >
              <span className="hidden sm:inline">[V] </span>
              {hud.cameraMode === 'first' ? '1ST' : '3RD'}
            </button>
          )}
          <button
            onClick={onToggleTouch}
            className={`px-2 py-1.5 min-h-[38px] text-[11px] sm:text-xs font-bold border-2 cursor-pointer whitespace-nowrap ${
              touchControls
                ? 'bg-[#173036] border-[#5ce1e6] text-[#c4fbff]'
                : 'bg-[#1a2530] border-[#36495c] text-[#8fa4b8]'
            }`}
            title="Show or hide mobile/tablet touch buttons"
          >
            TOUCH:{touchControls ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleCrt}
            className={`hidden md:inline-flex items-center px-2 py-1.5 min-h-[38px] text-xs font-bold border-2 cursor-pointer ${
              config.crtOn
                ? 'bg-[#1a2f26] border-[#39e58c] text-[#9effcb]'
                : 'bg-[#1a2530] border-[#36495c] text-[#8fa4b8]'
            }`}
          >
            CRT:{config.crtOn ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleMute}
            className={`hidden sm:inline-flex items-center px-2 py-1.5 min-h-[38px] text-xs font-bold border-2 cursor-pointer ${
              !muted
                ? 'bg-[#1a2530] border-[#536e88] text-[#dde7f0]'
                : 'bg-[#2b181a] border-[#ff4d4f] text-[#ffb3b4]'
            }`}
          >
            SFX:{muted ? 'OFF' : 'ON'}
          </button>
          <button
            onClick={onTogglePause}
            className="px-2.5 py-1.5 min-h-[38px] text-[11px] sm:text-xs font-bold uppercase bg-[#233140] hover:bg-[#2f4256] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer whitespace-nowrap"
          >
            Pause
          </button>
        </div>
      </header>

      {/* Collapsible Top-Left 64x64 Plant Radar Minimap */}
      {minimapOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`fixed top-14 sm:top-16 left-2.5 z-20 bg-[#0d141b]/95 border-2 p-1.5 w-[132px] sm:w-[162px] ${
            config.role === 'seeker' && isEndgameReveal ? 'border-[#ff4d4f]' : 'border-[#536e88]'
          }`}
        >
          <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#9bb0c4] mb-1">
            <span
              className={
                config.role === 'seeker' && isEndgameReveal
                  ? 'text-[#ff7878] font-mono-num'
                  : hud.playerFloor >= 2
                    ? 'text-[#f5a623] font-mono-num'
                    : hud.playerFloor === 1
                      ? 'text-[#5ce1e6]'
                      : 'text-[#c4ffe0]'
              }
            >
              {config.role === 'seeker' && isEndgameReveal
                ? `PING ${hud.endgameRevealTimer.toFixed(1)}s`
                : hud.playerFloor >= 2
                  ? `F${hud.playerFloor} TOWER`
                  : hud.playerFloor === 1
                    ? 'F1 DECK'
                    : 'F0 YARD'}
            </span>
            <button
              onClick={onToggleMinimapFull}
              className="px-1.5 py-0.5 bg-[#1b2836] hover:bg-[#26384a] border border-[#536e88] text-[#dde7f0] cursor-pointer"
              title="Switch between zoomed Local Radar and Full 64×64 Plant Map"
            >
              {minimapFull ? '64×64' : 'LOCAL'}
            </button>
          </div>
          <canvas
            ref={minimapCanvasRef}
            width={150}
            height={150}
            className="w-full aspect-square block border border-[#2a3b4d]"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="mt-1 flex items-center justify-between text-[9px] text-[#7f96ab] uppercase">
            <span>Cyan:F1</span>
            <span>Ylw:Stair</span>
            <span>Blu:Pond</span>
          </div>
        </div>
      )}

      {/* Phase Banners & Active Statuses (stacked above Seeker whiteout so countdown stays legible) */}
      {isPlaying && (
        <div className="pointer-events-none fixed top-14 sm:top-16 left-0 right-0 z-20 flex flex-col items-center gap-1 px-3">
          {hud.zoneLabel && (
            <div className="lg:hidden bg-[#101821]/85 border border-[#36495c] px-2.5 py-0.5 text-[10px] font-bold tracking-widest uppercase text-[#a8bdd1]">
              {hud.zoneLabel}
            </div>
          )}
          {isGrace && (
            <div className="bg-[#0f241c] border-2 border-[#39e58c] px-3 py-1 text-[11px] sm:text-xs font-mono-num font-bold tracking-widest uppercase text-[#b8ffda] text-center">
              {config.role === 'seeker'
                ? `OPENING GRACE — HOLD POSITION (${hud.graceTimer.toFixed(1)}s)`
                : `OPENING SCATTER GRACE — ${hud.graceTimer.toFixed(1)}s`}
            </div>
          )}
          {isWarning && (
            <div className="bg-[#4a1114] border-2 border-[#ff4d4f] px-3 py-1 text-[11px] sm:text-xs font-display font-bold tracking-widest uppercase text-[#ffd1d1]">
              FINAL 30s — SEEKER SPEED +15%
            </div>
          )}
          {isEndgameReveal && (
            <div className="bg-[#3d1016]/96 border-2 border-[#ff7a29] px-3 py-1 text-[10px] sm:text-xs font-mono-num font-bold tracking-wider uppercase text-[#ffe2c7] text-center">
              {config.role === 'hider'
                ? `FINAL 30s RADAR PING — YOUR LOCATION IS VISIBLE ON SEEKER MINIMAP (${hud.endgameRevealTimer.toFixed(1)}s)`
                : `ENDGAME RADAR ACTIVE — ALL SURVIVING HIDERS ON MINIMAP (${hud.endgameRevealTimer.toFixed(1)}s)`}
            </div>
          )}

          {/* Dynamic Shift Event Banner (Warning / Active) */}
          {hud.eventPhase !== 'idle' && hud.eventType && (
            <div
              className={`px-3.5 py-1 text-[10px] sm:text-xs font-mono-num font-bold tracking-wider uppercase text-center border-2 ${
                hud.eventPhase === 'warning'
                  ? 'bg-[#2b200c]/95 border-[#f5a623] text-[#ffe5ad]'
                  : hud.eventType === 'toxic_gas'
                    ? 'bg-[#1a2b10]/96 border-[#a3e635] text-[#e6ffba]'
                    : hud.eventType === 'steam_blowout'
                      ? 'bg-[#102933]/96 border-[#5ce1e6] text-[#d6fdff]'
                      : 'bg-[#281b0c]/96 border-[#f5a623] text-[#ffe1a3]'
              }`}
            >
              {hud.eventPhase === 'warning'
                ? `ALERT · ${
                    hud.eventType === 'toxic_gas'
                      ? 'TOXIC GAS LEAK'
                      : hud.eventType === 'steam_blowout'
                        ? 'STEAM PRESSURE BLOWOUT'
                        : 'POWER BROWNOUT'
                  } IN ${hud.eventTimer.toFixed(1)}s · ${hud.eventSector}`
                : hud.eventType === 'toxic_gas'
                  ? `TOXIC GAS LEAK · ${hud.eventSector} (${hud.eventTimer.toFixed(1)}s) — SLOWS & DRAWS SEEKER`
                  : hud.eventType === 'steam_blowout'
                    ? `STEAM PRESSURE BLOWOUT (${hud.eventTimer.toFixed(1)}s) — VENTS SURGING · LOW VISIBILITY`
                    : `POWER BROWNOUT (${hud.eventTimer.toFixed(1)}s) — LOW LIGHT · PLC OFFLINE`}
            </div>
          )}
          {isSeekerStunned && (
            <div
              className={`px-3.5 py-1 text-[11px] sm:text-xs font-mono-num font-bold tracking-wider uppercase text-center shadow-lg ${
                config.role === 'seeker'
                  ? 'bg-[#0d141c] border-2 border-[#1f2e3d] text-white'
                  : 'bg-[#0e2633]/96 border-2 border-[#5ce1e6] text-[#d8fcff]'
              }`}
            >
              {config.role === 'seeker'
                ? `STUNNED — VISION BLINDED & LOCKED (${hud.seekerStunTimer.toFixed(1)}s)`
                : `SEEKER STUNNED — ${hud.seekerStunTimer.toFixed(1)}s`}
            </div>
          )}
          {/* Seeker 5-Second Camera-Wide Visual Lock-On Progress Bar (Max 1.5x) */}
          {config.role === 'seeker' &&
            !isGrace &&
            !isSeekerStunned &&
            (hud.spotLockActive || hud.spotLockFrac > 0 || hud.revealedInFov) && (
              <div className="w-72 sm:w-96 bg-[#0d141d]/95 border-2 border-[#f5a623] px-3 py-1.5 shadow-lg">
                <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider mb-1">
                  <span
                    className={
                      hud.spotLocked || hud.revealedInFov
                        ? 'text-[#ff6b6b]'
                        : hud.spotLockActive
                          ? 'text-[#ffd58a]'
                          : 'text-[#9bb0c4]'
                    }
                  >
                    {hud.revealedInFov && !hud.spotLockActive && hud.spotLockFrac <= 0
                      ? 'REVEALED TARGET — ALERT RISING'
                      : hud.spotLocked
                        ? 'VISUAL LOCKED — ALERT RISING'
                        : hud.spotLockActive
                          ? 'CAMERA LOCK-ON'
                          : 'LOS LOST — LOCK DRAINING'}
                  </span>
                  <div className="flex items-center gap-2 font-mono-num shrink-0">
                    {hud.spotLockActive && !hud.spotLocked && hud.spotLockRate > 0 && (
                      <span
                        className={`text-[10px] font-black px-1.5 py-0.25 border ${
                          hud.spotLockRate >= 1.25
                            ? 'bg-[#3d1618] border-[#ff6b6b] text-[#ffc4c4]'
                            : hud.spotLockRate >= 0.85
                              ? 'bg-[#33240d] border-[#f5a623] text-[#ffe0a3]'
                              : 'bg-[#12202d] border-[#536e88] text-[#a7c2db]'
                        }`}
                      >
                        {hud.spotLockRate.toFixed(2)}×{' '}
                        {hud.spotLockRate >= 1.25 ? 'CLOSE' : hud.spotLockRate >= 0.85 ? 'MID' : 'FAR'}
                      </span>
                    )}
                    <span className="text-[#eef4fa]">
                      {hud.revealedInFov && !hud.spotLockActive && hud.spotLockFrac <= 0
                        ? 'INSTANT'
                        : `${hud.spotLockSeconds.toFixed(1)}s / 5.0s`}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 bg-[#080d12] border border-[#36495c]">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${
                        hud.revealedInFov && !hud.spotLockActive && hud.spotLockFrac <= 0
                          ? 100
                          : Math.min(100, Math.round(hud.spotLockFrac * 100))
                      }%`,
                      backgroundColor:
                        hud.spotLocked || (hud.revealedInFov && !hud.spotLockActive && hud.spotLockFrac <= 0)
                          ? '#ff4d4f'
                          : hud.spotLockActive
                            ? hud.spotLockRate >= 1.25
                              ? '#ff7a29'
                              : '#f5a623'
                            : '#6f89a3',
                    }}
                  />
                </div>
                {hud.revealedInFov && (hud.spotLockActive || hud.spotLockFrac > 0) && (
                  <div className="mt-1 text-[9px] font-mono-num uppercase tracking-wider text-[#ff9b9b]">
                    REVEALED TARGET IN SIGHT — BYPASSING 5s DELAY
                  </div>
                )}
              </div>
            )}

          {hud.statusTags.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {hud.statusTags.map((tag) => (
                <div
                  key={tag}
                  className="bg-[#121c26] border border-[#5ce1e6] px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#c4fbff]"
                >
                  {tag}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Eliminated Hider Spectate & Take Control Bar */}
      {isPlaying && config.role === 'hider' && hud.playerEliminated && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-lg bg-[#0f1720]/96 border-2 border-[#ff4d4f] p-3 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#2b3c4d]">
            <div>
              <div className="text-[10px] font-mono-num font-bold uppercase tracking-[0.18em] text-[#ff7878]">
                YOU WERE ELIMINATED
              </div>
              <div className="font-display text-sm sm:text-base font-bold text-[#eef4fa]">
                SPECTATING: <span className="text-[#39e58c]">{hud.spectatingName || 'TEAMMATE'}</span>
              </div>
            </div>
            <div className="font-mono-num text-xs font-bold uppercase text-[#ffd58a]">
              {hud.aliveHiders} SURVIVOR{hud.aliveHiders === 1 ? '' : 'S'} LEFT
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => onCycleSpectate(-1)}
              disabled={hud.aliveHiders <= 1}
              className={`px-3 py-2.5 text-xs font-display font-bold uppercase tracking-wider border-2 cursor-pointer ${
                hud.aliveHiders > 1
                  ? 'bg-[#1a2734] hover:bg-[#243647] border-[#536e88] text-[#e6eff7]'
                  : 'bg-[#131b24] border-[#2c3b4a] text-[#60758a] cursor-not-allowed'
              }`}
            >
              ← Prev
            </button>

            <button
              onClick={onTakeControl}
              disabled={!hud.canTakeControl}
              className="mc-btn mc-btn-primary flex-1 py-2.5 px-4 text-xs sm:text-sm font-display font-bold tracking-[0.1em]"
            >
              Take Control of {hud.spectatingName || 'Ally'}
            </button>

            <button
              onClick={() => onCycleSpectate(1)}
              disabled={hud.aliveHiders <= 1}
              className={`px-3 py-2.5 text-xs font-display font-bold uppercase tracking-wider border-2 cursor-pointer ${
                hud.aliveHiders > 1
                  ? 'bg-[#1a2734] hover:bg-[#243647] border-[#536e88] text-[#e6eff7]'
                  : 'bg-[#131b24] border-[#2c3b4a] text-[#60758a] cursor-not-allowed'
              }`}
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* MOBILE & TABLET: Left-Thumb 4-Way D-Pad */}
      {isPlaying && touchControls && !hud.playerEliminated && (
        <div
          ref={dpadContainerRef}
          onPointerDown={onDpadPointerDown}
          onPointerMove={onDpadPointerMove}
          onPointerUp={onDpadPointerEnd}
          onPointerCancel={onDpadPointerEnd}
          style={{ touchAction: 'none' }}
          className="fixed bottom-4 left-4 z-20 w-44 h-44 sm:w-48 sm:h-48 grid grid-cols-3 grid-rows-3 gap-1.5 p-1.5 bg-[#0f161e]/82 border-2 border-[#36495c]"
          aria-label="Movement D-Pad"
        >
          <div />
          <div
            className={`flex items-center justify-center border-2 text-lg font-black ${
              dpadActive.up
                ? 'bg-[#f5a623] border-[#ffe0a3] text-[#0d1218]'
                : 'bg-[#1a2633]/95 border-[#536e88] text-[#eef4fa]'
            }`}
          >
            ▲
          </div>
          <div />
          <div
            className={`flex items-center justify-center border-2 text-lg font-black ${
              dpadActive.left
                ? 'bg-[#f5a623] border-[#ffe0a3] text-[#0d1218]'
                : 'bg-[#1a2633]/95 border-[#536e88] text-[#eef4fa]'
            }`}
          >
            ◀
          </div>
          <div className="flex items-center justify-center bg-[#121a23]/80 border border-[#2b3b4c] text-[10px] font-bold text-[#7f96ab]">
            MOVE
          </div>
          <div
            className={`flex items-center justify-center border-2 text-lg font-black ${
              dpadActive.right
                ? 'bg-[#f5a623] border-[#ffe0a3] text-[#0d1218]'
                : 'bg-[#1a2633]/95 border-[#536e88] text-[#eef4fa]'
            }`}
          >
            ▶
          </div>
          <div />
          <div
            className={`flex items-center justify-center border-2 text-lg font-black ${
              dpadActive.down
                ? 'bg-[#f5a623] border-[#ffe0a3] text-[#0d1218]'
                : 'bg-[#1a2633]/95 border-[#536e88] text-[#eef4fa]'
            }`}
          >
            ▼
          </div>
          <div />
        </div>
      )}

      {/* Bottom-Right Action Deck (NO zoom buttons on mobile/tablet touch view — pinch-to-zoom only!) */}
      {isPlaying && !hud.playerEliminated && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2"
        >
          {touchControls && (
            <div className="pointer-events-none text-[10px] font-bold uppercase tracking-wider text-[#b7cadb] bg-[#101821]/85 border border-[#36495c] px-2 py-0.5">
              Drag screen to look
              {config.role === 'hider' && hud.cameraMode === 'third' ? ' · Pinch to zoom' : ''}
            </div>
          )}

          {/* Secondary Row: Desktop-only 3rd-Person Zoom (-/+), Touch View Toggle, or Seeker Thermal Pulse */}
          <div className="flex items-stretch gap-2">
            {!touchControls && config.role === 'hider' && hud.cameraMode === 'third' && (
              <div className="flex items-stretch bg-[#121a23]/95 border-2 border-[#536e88]">
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onAdjustZoom(-1.2);
                    SFX.uiClick();
                  }}
                  style={{ touchAction: 'none' }}
                  className="min-h-[42px] w-10 text-base font-black text-[#eef4fa] hover:bg-[#223242] active:bg-[#2d4257] cursor-pointer"
                  title="Zoom In (Scroll Up or =)"
                >
                  +
                </button>
                <div className="px-2 flex flex-col justify-center items-center border-x border-[#36495c] text-[10px] font-bold text-[#9bb0c4] font-mono-num">
                  <span className="text-[8px] uppercase opacity-80">ZOOM</span>
                  <span className="text-[#eef4fa]">{hud.thirdZoomDist.toFixed(1)}m</span>
                </div>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onAdjustZoom(1.2);
                    SFX.uiClick();
                  }}
                  style={{ touchAction: 'none' }}
                  className="min-h-[42px] w-10 text-base font-black text-[#eef4fa] hover:bg-[#223242] active:bg-[#2d4257] cursor-pointer"
                  title="Zoom Out (Scroll Down or -)"
                >
                  −
                </button>
              </div>
            )}

            {touchControls && config.role === 'hider' && (
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleCamera();
                }}
                style={{ touchAction: 'none' }}
                className="min-h-[44px] min-w-[66px] px-2.5 py-1.5 border-2 bg-[#1d2b38]/95 active:bg-[#2d4154] border-[#f5a623] text-[#ffd894] text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
              >
                <div className="text-[9px] opacity-80">VIEW</div>
                <div>{hud.cameraMode === 'first' ? '1ST' : '3RD'}</div>
              </button>
            )}

            {config.role === 'hider' && (
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onTriggerStun();
                }}
                disabled={hud.stunCd > 0 || hud.graceTimer > 0}
                style={{ touchAction: 'none' }}
                className={`relative overflow-hidden min-h-[48px] min-w-[126px] px-3 py-1.5 border-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                  hud.stunReady
                    ? 'bg-[#0e3440]/95 active:bg-[#195366] border-[#5ce1e6] text-[#e0fdff]'
                    : hud.stunCd > 0 || hud.graceTimer > 0
                      ? 'bg-[#151e27]/90 border-[#36495c] text-[#7c92a6] cursor-not-allowed'
                      : 'bg-[#16222e]/95 active:bg-[#213345] border-[#4b6782] text-[#b4cadf]'
                }`}
                title="Close-Range Stun (≤3.5m): disables Seeker for 3.5s (2:00 cooldown)"
              >
                {hud.stunCd > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-[#5ce1e6]/20 pointer-events-none"
                    style={{
                      width: `${Math.max(0, Math.min(100, ((STUN_COOLDOWN - hud.stunCd) / STUN_COOLDOWN) * 100))}%`,
                    }}
                  />
                )}
                <div className="relative text-[10px] opacity-85">
                  {touchControls ? 'STUN SEEKER' : '[F] STUN SEEKER'}
                </div>
                <div className="relative font-mono-num text-[11px]">
                  {hud.graceTimer > 0
                    ? 'GRACE LOCK'
                    : hud.stunCd > 0
                      ? `CD ${formatTimer(hud.stunCd)}`
                      : hud.isHidden
                        ? 'EXIT TO STUN'
                        : hud.seekerStunTimer > 0
                          ? `STUNNED ${hud.seekerStunTimer.toFixed(1)}s`
                          : hud.stunReady
                            ? 'IN RANGE · STUN!'
                            : `≤${STUN_RANGE.toFixed(1)}m (${Math.min(99, hud.seekerDist).toFixed(0)}m)`}
                </div>
              </button>
            )}

            {config.role === 'seeker' && (
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (hud.pulseReady) onTriggerPulse();
                }}
                disabled={!hud.pulseReady}
                style={{ touchAction: 'none' }}
                className={`relative overflow-hidden min-h-[52px] min-w-[126px] px-3.5 py-2 border-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                  hud.pulseReady
                    ? 'bg-[#122b33]/95 active:bg-[#1e4854] border-[#5ce1e6] text-[#d6fcff]'
                    : 'bg-[#151e27]/90 border-[#36495c] text-[#7c92a6] cursor-not-allowed'
                }`}
              >
                {hud.pulseCd > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-[#5ce1e6]/20 pointer-events-none"
                    style={{ width: `${Math.max(0, Math.min(100, ((8 - hud.pulseCd) / 8) * 100))}%` }}
                  />
                )}
                <div className="relative text-[10px] opacity-80">
                  {touchControls ? 'THERMAL PULSE' : '[F] THERMAL PULSE'}
                </div>
                <div className="relative font-mono-num">
                  {hud.seekerStunTimer > 0
                    ? `STUNNED ${hud.seekerStunTimer.toFixed(1)}s`
                    : hud.graceTimer > 0
                      ? 'GRACE LOCK'
                      : hud.pulseCd > 0
                        ? `CD ${hud.pulseCd.toFixed(1)}s`
                        : 'SWEEP READY'}
                </div>
              </button>
            )}

            {/* [G] Active Tactical Perk Button */}
            {(() => {
              const spec = getActivePerkSpec(hud.activePerkId);
              const maxCd = Math.max(1, spec.cooldown || 30);
              const maxDur = Math.max(1, spec.duration || 5);
              const isRunning = hud.activePerkTimer > 0;
              const onCd = hud.activePerkCd > 0;
              const pct = isRunning
                ? Math.min(100, (hud.activePerkTimer / maxDur) * 100)
                : onCd
                  ? Math.max(0, Math.min(100, ((maxCd - hud.activePerkCd) / maxCd) * 100))
                  : 100;
              return (
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (hud.activePerkReady) onTriggerPerk();
                  }}
                  disabled={!hud.activePerkReady}
                  style={{ touchAction: 'none' }}
                  title={`${spec.name}: ${spec.desc} (Passive: ${hud.passivePerkName})`}
                  className={`relative overflow-hidden min-h-[48px] min-w-[124px] px-3 py-1.5 border-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                    isRunning
                      ? 'bg-[#1a3324]/95 border-[#39e58c] text-[#d2ffea]'
                      : hud.activePerkReady
                        ? 'bg-[#2a200e]/95 active:bg-[#3d2f14] border-[#f5a623] text-[#ffe5b0]'
                        : 'bg-[#151e27]/90 border-[#36495c] text-[#7c92a6] cursor-not-allowed'
                  }`}
                >
                  {(isRunning || onCd) && (
                    <div
                      className={`absolute inset-y-0 left-0 pointer-events-none ${
                        isRunning ? 'bg-[#39e58c]/28' : 'bg-[#f5a623]/18'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="relative text-[10px] opacity-85 truncate max-w-[140px]">
                    {touchControls ? hud.activePerkName : `[G] ${hud.activePerkName}`}
                  </div>
                  <div className="relative font-mono-num text-[11px]">
                    {isRunning
                      ? `ACTIVE ${hud.activePerkTimer.toFixed(1)}s`
                      : onCd
                        ? `CD ${hud.activePerkCd.toFixed(1)}s`
                        : 'READY'}
                  </div>
                </button>
              );
            })()}
          </div>

          {/* Subtle Passive Perk Readout */}
          <div className="pointer-events-none text-[10px] font-mono-num uppercase tracking-wider text-[#9bb8cc]">
            PASSIVE: <span className="text-[#39e58c] font-bold">{hud.passivePerkName}</span>
          </div>

          {/* Primary Bottom Row: Interact + Jump + Sprint */}
          <div className="flex items-stretch gap-2">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                if (!hud.interactDisabled) onInteract();
              }}
              disabled={hud.interactDisabled}
              style={{ touchAction: 'none' }}
              className={`min-h-[54px] min-w-[106px] px-3 py-2 border-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                hud.interactReady && !hud.interactDisabled
                  ? 'bg-[#1a3026]/95 active:bg-[#264b3b] border-[#39e58c] text-[#c4ffe0]'
                  : 'bg-[#151e27]/90 border-[#36495c] text-[#6d8296] cursor-not-allowed'
              }`}
            >
              <div className="text-[10px] opacity-80">{touchControls ? 'ACTION' : '[R] INTERACT'}</div>
              <div>{hud.interactLabel}</div>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                if (!isSeekerMoveLocked) onJump();
              }}
              disabled={isSeekerMoveLocked}
              style={{ touchAction: 'none' }}
              className={`min-h-[54px] min-w-[80px] px-3 py-2 border-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                isSeekerMoveLocked
                  ? 'bg-[#151e27]/90 border-[#36495c] text-[#6d8296] cursor-not-allowed'
                  : hud.airborne
                    ? 'bg-[#15343d] border-[#5ce1e6] text-[#d6fcff]'
                    : 'bg-[#182532]/95 active:bg-[#23374a] border-[#5ce1e6] text-[#d6fcff]'
              }`}
            >
              <div className="text-[10px] opacity-80">{touchControls ? 'TAP' : '[SPACE]'}</div>
              <div>{isSeekerMoveLocked ? 'LOCKED' : 'JUMP'}</div>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                if (isSeekerMoveLocked) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                onSprintHeld(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onSprintHeld(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                onSprintHeld(false);
              }}
              disabled={isSeekerMoveLocked}
              style={{ touchAction: 'none' }}
              className={`min-h-[54px] min-w-[84px] px-3 py-2 border-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                isSeekerMoveLocked
                  ? 'bg-[#151e27]/90 border-[#36495c] text-[#6d8296] cursor-not-allowed'
                  : hud.sprintingNow
                    ? 'bg-[#3d280c] border-[#f5a623] text-[#ffe2ad]'
                    : 'bg-[#151e27]/95 active:bg-[#223242] border-[#536e88] text-[#dde7f0]'
              }`}
            >
              <div className="text-[10px] opacity-80">{touchControls ? 'HOLD' : '[SHIFT]'}</div>
              <div>{isSeekerMoveLocked ? 'LOCKED' : 'SPRINT'}</div>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
