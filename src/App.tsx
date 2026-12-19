/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LevelEditorScreen } from './components/LevelEditorScreen';
import { LockerScreen, LockerTab } from './components/LockerScreen';
import { SetupScreen, SetupStep } from './components/SetupScreen';
import { PauseModal, ReportModal } from './components/ShiftModals';
import { TutorialOverlay } from './components/TutorialOverlay';
import { detectTouchDevice, MAP_CATALOG } from './components/uiData';
import { WelcomeScreen } from './components/WelcomeScreen';
import { SFX } from './game/audio';
import {
  cloneBlueprint,
  loadProgress,
  parseMapFromJson,
  saveProgress,
  serializeMapToJson,
} from './game/maps';
import {
  ActivePerkId,
  EditorDragPayload,
  GameState,
  getActivePerkSpec,
  getPassivePerkSpec,
  GRACE_DURATION,
  GraphicsQuality,
  HudSnapshot,
  MapId,
  PassivePerkId,
  PerfStats,
  PerkId,
  ProgressData,
  ReportData,
  Role,
  SHIFT_DURATION,
  ShiftConfig,
  TileType,
  UpperTileType,
} from './game/types';
import { VoxelEngine } from './game/VoxelEngine';

function cloneProgressState(prog: ProgressData): ProgressData {
  return {
    ...prog,
    unlockedOutfits: [...prog.unlockedOutfits],
    unlockedPalettes: [...prog.unlockedPalettes],
    unlockedPerks: [...prog.unlockedPerks],
    savedCustomMaps: prog.savedCustomMaps.map((s) => ({
      ...s,
      map: s.map,
    })),
  };
}

function makeInitialConfig(prog: ProgressData): ShiftConfig {
  return {
    mapId: 'chem',
    role: 'hider',
    diff: 'operator',
    camRot: 0,
    cameraMode: 'third',
    crtOn: true,
    shiftEvents: true,
    activePerk: prog.equippedActivePerk,
    passivePerk: prog.equippedPassivePerk,
    graphicsQuality: prog.graphicsQuality ?? 'medium',
    showFps: Boolean(prog.showFps),
  };
}

function makeInitialHud(prog: ProgressData): HudSnapshot {
  const activeSpec = getActivePerkSpec(prog.equippedActivePerk);
  const passiveSpec = getPassivePerkSpec(prog.equippedPassivePerk);
  return {
    shiftTimer: SHIFT_DURATION,
    graceTimer: GRACE_DURATION,
    meter: 0,
    stamina: 100,
    cameraMode: 'third',
    thirdZoomDist: 4.8,
    playerFloor: 0,
    airborne: false,
    inWater: false,
    pointerLocked: false,
    isHidden: false,
    hiddenInChiller: false,
    coldVesselName: '',
    shiverFrac: 0,
    interactLabel: 'Standby',
    interactReady: false,
    interactDisabled: true,
    sprintingNow: false,
    pulseCd: 0,
    pulseReady: false,
    knockCd: 0,
    stunCd: 0,
    stunReady: false,
    stunInRange: false,
    seekerDist: 99,
    seekerStunTimer: 0,
    endgameRevealTimer: 0,
    hoverTag: '',
    hoverCoord: 'F0 --',
    statusTags: [],
    zoneLabel: '',
    spotLockFrac: 0,
    spotLockSeconds: 0,
    spotLockActive: false,
    spotLockRate: 0,
    spotLocked: false,
    revealedInFov: false,
    aliveHiders: 5,
    totalHiders: 5,
    playerEliminated: false,
    spectatingName: '',
    canTakeControl: false,
    activePerkId: prog.equippedActivePerk,
    activePerkName: activeSpec.name,
    activePerkShort: activeSpec.shortLabel,
    activePerkTimer: 0,
    activePerkDuration: activeSpec.duration || 5,
    activePerkCd: 0,
    activePerkReady: true,
    passivePerkId: prog.equippedPassivePerk,
    passivePerkName: passiveSpec.name,
    passivePerkShort: passiveSpec.shortLabel,
    eventPhase: 'idle',
    eventType: null,
    eventSector: '',
    eventTimer: 0,
    inToxicGas: false,
    inSteamBlowout: false,
    inPowerBrownout: false,
  };
}

const ALL_MAP_IDS: MapId[] = MAP_CATALOG.map((m) => m.id);

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelEngine | null>(null);

  const [progress, setProgress] = useState<ProgressData>(() => loadProgress());
  const [config, setConfig] = useState<ShiftConfig>(() => makeInitialConfig(loadProgress()));
  const [hud, setHud] = useState<HudSnapshot>(() => makeInitialHud(loadProgress()));
  const [gameState, setGameState] = useState<GameState>('WELCOME');
  const [setupStep, setSetupStep] = useState<SetupStep>('role');
  const [report, setReport] = useState<ReportData | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});
  const [upperPreviewUrls, setUpperPreviewUrls] = useState<Record<number, string>>({});
  const [mapThumbnails, setMapThumbnails] = useState<Partial<Record<MapId, string>>>({});
  const [muted, setMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [perf, setPerf] = useState<PerfStats | null>(null);

  // Pre-game Controls Tutorial overlay (auto-shows once before first shift + reopenable anytime)
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(false);
  const [pendingStartFromEditor, setPendingStartFromEditor] = useState<boolean | null>(null);

  // Compact HUD Minimap state
  const [minimapOpen, setMinimapOpen] = useState<boolean>(true);
  const [minimapFull, setMinimapFull] = useState<boolean>(false);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mobile & Tablet touch controls
  const [touchControls, setTouchControls] = useState<boolean>(() => detectTouchDevice());
  const [dpadActive, setDpadActive] = useState({ up: false, down: false, left: false, right: false });
  const dpadPointerIdRef = useRef<number | null>(null);
  const dpadContainerRef = useRef<HTMLDivElement | null>(null);

  // Locker & 2-Floor Level Editor state
  const [lockerRole, setLockerRole] = useState<Role>('hider');
  const [lockerTab, setLockerTab] = useState<LockerTab>('perks');
  const [editorFloor, setEditorFloor] = useState<0 | 1>(0);
  const [editorBrush, setEditorBrush] = useState<TileType>(TileType.WALL);
  const [editorUpperBrush, setEditorUpperBrush] = useState<UpperTileType>(UpperTileType.PLATFORM);
  const [editorSpawnTool, setEditorSpawnTool] = useState<Role | null>(null);
  const [editorBeltDir, setEditorBeltDir] = useState<number>(1);
  const [editorValid, setEditorValid] = useState<boolean>(true);
  const [editorPaletteOpen, setEditorPaletteOpen] = useState<boolean>(true);
  const [saveBanner, setSaveBanner] = useState<string>('');

  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const setupStepRef = useRef<SetupStep>(setupStep);
  setupStepRef.current = setupStep;
  const tutorialOpenRef = useRef<boolean>(tutorialOpen);
  tutorialOpenRef.current = tutorialOpen;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialProg = loadProgress();
    const initialCfg = makeInitialConfig(initialProg);
    setProgress(cloneProgressState(initialProg));
    setConfig(initialCfg);

    const engine = new VoxelEngine(container, initialCfg, initialProg, {
      onHudUpdate: (snap) => {
        setHud(snap);
        setConfig((prev) => (prev.cameraMode !== snap.cameraMode ? { ...prev, cameraMode: snap.cameraMode } : prev));
      },
      onPerfUpdate: (stats) => {
        setPerf(stats);
      },
      onShiftFinish: (rep) => {
        setReport(rep);
        setGameState('REPORT');
      },
      onGameStateRequest: (next) => {
        engine.setGameState(next);
        setGameState(next);
      },
      onEditorValidation: (valid) => setEditorValid(valid),
      onProgressMutated: () => {
        saveProgress(engine.progress);
        setProgress(cloneProgressState(engine.progress));
      },
    });

    engineRef.current = engine;
    setPreviewUrls(engine.getPreviewUrls());
    setUpperPreviewUrls(engine.getUpperPreviewUrls());

    return () => {
      SFX.setMenuMusicWanted(false);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Main menu background music lifecycle (plays on Welcome, Setup, Locker, Editor; fades out during Shift)
  useEffect(() => {
    const inMenu =
      gameState === 'WELCOME' ||
      gameState === 'SETUP' ||
      gameState === 'LOCKER' ||
      gameState === 'EDITOR';
    SFX.setMenuMusicWanted(inMenu);
  }, [gameState]);

  // Auto-scroll window/document to top on menu page & modal transitions (mobile & tablet safety)
  useEffect(() => {
    window.scrollTo?.({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [gameState, setupStep, tutorialOpen]);

  // Unlock Web Audio on first user gesture so main menu soundtrack begins smoothly
  useEffect(() => {
    const onFirstGesture = () => {
      SFX.unlock();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  // Zero-re-render 12.5fps Minimap Canvas Paint Loop
  useEffect(() => {
    if ((gameState !== 'PLAYING' && gameState !== 'PAUSED') || !minimapOpen) return;
    const draw = () => {
      if (minimapCanvasRef.current && engineRef.current) {
        engineRef.current.drawMinimap(minimapCanvasRef.current, minimapFull);
      }
    };
    draw();
    const id = window.setInterval(draw, 80);
    return () => window.clearInterval(id);
  }, [gameState, minimapOpen, minimapFull]);

  const updateConfig = useCallback((partial: Partial<ShiftConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      if (partial.role) {
        next.cameraMode = next.role === 'seeker' ? 'first' : 'third';
      }
      engineRef.current?.setConfig(partial);
      return next;
    });
    SFX.unlock();
    SFX.uiClick();
  }, []);

  const transitionState = useCallback((next: GameState, resetWizard = false) => {
    engineRef.current?.setGameState(next);
    setGameState(next);
    if (next === 'SETUP' && resetWizard) setSetupStep('role');
    if (next === 'EDITOR') {
      setEditorFloor(0);
      setEditorSpawnTool(null);
      engineRef.current?.setEditorSpawnTool(null);
      setMapThumbnails((prev) => {
        if (!prev.custom) return prev;
        const nextThumbs = { ...prev };
        delete nextThumbs.custom;
        return nextThumbs;
      });
    }
    setDpadActive({ up: false, down: false, left: false, right: false });
    dpadPointerIdRef.current = null;
    SFX.unlock();
    SFX.uiClick();
  }, []);

  const openLockerWithTab = useCallback(
    (tab: LockerTab = 'perks') => {
      setLockerTab(tab);
      transitionState('LOCKER');
    },
    [transitionState],
  );

  const handleRequestMapThumbnails = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const cached = eng.getCachedMapThumbnails();
    setMapThumbnails((prev) => ({ ...prev, ...cached }));
    eng.ensureMapThumbnails(ALL_MAP_IDS, (mapId, url) => {
      setMapThumbnails((prev) => ({ ...prev, [mapId]: url }));
    });
  }, []);

  const handleHoverMap = useCallback(
    (hoveredMapId: MapId | null) => {
      engineRef.current?.previewBackgroundMap(hoveredMapId ?? config.mapId);
    },
    [config.mapId],
  );

  const launchShiftImmediate = useCallback((fromEditor = false) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (fromEditor) {
      saveProgress(eng.progress);
      eng.setConfig({ mapId: 'custom' });
    }
    setReport(null);
    eng.startShift(fromEditor);
    setConfig((prev) => ({
      ...prev,
      ...(fromEditor ? { mapId: 'custom' as MapId } : {}),
      cameraMode: eng.config.cameraMode,
    }));
    setGameState('PLAYING');
  }, []);

  // Auto-show Controls Tutorial once before the very first shift
  const handleRequestStartShift = useCallback(
    (fromEditor = false) => {
      const eng = engineRef.current;
      if (eng && !eng.progress.tutorialSeen) {
        setPendingStartFromEditor(fromEditor);
        setTutorialOpen(true);
        SFX.unlock();
        SFX.uiClick();
        return;
      }
      launchShiftImmediate(fromEditor);
    },
    [launchShiftImmediate],
  );

  const handleConfirmTutorial = useCallback(() => {
    const eng = engineRef.current;
    if (eng && !eng.progress.tutorialSeen) {
      eng.progress.tutorialSeen = true;
      saveProgress(eng.progress);
      setProgress((prev) => ({ ...prev, tutorialSeen: true }));
    }
    const pending = pendingStartFromEditor;
    setTutorialOpen(false);
    setPendingStartFromEditor(null);
    if (pending !== null) {
      launchShiftImmediate(pending);
    } else {
      SFX.uiClick();
    }
  }, [launchShiftImmediate, pendingStartFromEditor]);

  const handleCloseTutorial = useCallback(() => {
    setTutorialOpen(false);
    setPendingStartFromEditor(null);
    SFX.uiClick();
  }, []);

  const handleOpenTutorial = useCallback(() => {
    setPendingStartFromEditor(null);
    setTutorialOpen(true);
    SFX.unlock();
    SFX.uiClick();
  }, []);

  const handleCyclePanoramaMap = useCallback(() => {
    const order: MapId[] = ['chem', 'ammonia', 'petrochem', 'food', 'noodle', 'dairy', 'custom'];
    const idx = order.indexOf(config.mapId);
    updateConfig({ mapId: order[(idx + 1) % order.length] });
  }, [config.mapId, updateConfig]);

  const handleCycleCamera = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const next = eng.cycleCameraMode();
    setConfig((prev) => ({ ...prev, cameraMode: next }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      SFX.setMuted(next);
      if (!next) {
        SFX.unlock();
        SFX.uiClick();
      }
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicMuted((prev) => {
      const next = !prev;
      SFX.unlock();
      SFX.setMusicMuted(next);
      SFX.uiClick();
      return next;
    });
  }, []);

  const handleToggleCrt = useCallback(() => {
    setConfig((prev) => {
      const next = !prev.crtOn;
      engineRef.current?.setConfig({ crtOn: next });
      return { ...prev, crtOn: next };
    });
    SFX.uiClick();
  }, []);

  const handleToggleTouch = useCallback(() => {
    setTouchControls((prev) => !prev);
    SFX.uiClick();
  }, []);

  const handleChangeGraphicsQuality = useCallback((quality: GraphicsQuality) => {
    const eng = engineRef.current;
    if (eng) {
      eng.progress.graphicsQuality = quality;
      saveProgress(eng.progress);
      eng.setConfig({ graphicsQuality: quality });
      setProgress(cloneProgressState(eng.progress));
    }
    setConfig((prev) => ({ ...prev, graphicsQuality: quality }));
    SFX.unlock();
    SFX.uiClick();
  }, []);

  const handleToggleShowFps = useCallback(() => {
    setConfig((prev) => {
      const next = !prev.showFps;
      const eng = engineRef.current;
      if (eng) {
        eng.progress.showFps = next;
        saveProgress(eng.progress);
        eng.setConfig({ showFps: next });
        setProgress(cloneProgressState(eng.progress));
      }
      if (!next) setPerf(null);
      return { ...prev, showFps: next };
    });
    SFX.unlock();
    SFX.uiClick();
  }, []);

  // Multi-touch 4-Way D-Pad pointer handling
  const updateDpadFromClient = useCallback((clientX: number, clientY: number) => {
    const el = dpadContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const dead = 0.22;
    const right = dx > dead;
    const left = dx < -dead;
    const up = dy < -dead;
    const down = dy > dead;
    setDpadActive({ up, down, left, right });
    engineRef.current?.setTouchMoveVector((right ? 1 : 0) - (left ? 1 : 0), (up ? 1 : 0) - (down ? 1 : 0));
  }, []);

  const handleDpadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    SFX.unlock();
    dpadPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateDpadFromClient(e.clientX, e.clientY);
  };

  const handleDpadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateDpadFromClient(e.clientX, e.clientY);
  };

  const handleDpadPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    dpadPointerIdRef.current = null;
    setDpadActive({ up: false, down: false, left: false, right: false });
    engineRef.current?.setTouchMoveVector(0, 0);
  };

  // Global keyboard shortcuts for UI states
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return;
      }

      const k = e.key.toLowerCase();
      if (tutorialOpenRef.current) {
        if (k === 'escape') handleCloseTutorial();
        else if (k === 'enter') {
          e.preventDefault();
          handleConfirmTutorial();
        }
        return;
      }
      if (gameStateRef.current === 'EDITOR' && k === 't') {
        setEditorBeltDir((prev) => {
          const next = (prev + 1) % 4;
          if (engineRef.current) engineRef.current.editorBeltDir = next;
          SFX.uiClick();
          return next;
        });
      } else if (gameStateRef.current === 'EDITOR' && k === 'l') {
        setEditorFloor((prev) => {
          const next: 0 | 1 = prev === 0 ? 1 : 0;
          engineRef.current?.setEditorFloor(next);
          if (next === 1) {
            setEditorSpawnTool(null);
            engineRef.current?.setEditorSpawnTool(null);
          }
          return next;
        });
      } else if (gameStateRef.current === 'PLAYING' && k === 'm') {
        setMinimapOpen((prev) => !prev);
        SFX.uiClick();
      } else if (k === 'enter') {
        if (gameStateRef.current === 'WELCOME') {
          e.preventDefault();
          transitionState('SETUP', true);
        } else if (gameStateRef.current === 'SETUP') {
          e.preventDefault();
          if (setupStepRef.current === 'role') {
            setSetupStep('map');
            SFX.uiStep();
          } else if (setupStepRef.current === 'map') {
            setSetupStep('difficulty');
            SFX.uiStep();
          } else {
            handleRequestStartShift(false);
          }
        } else if (gameStateRef.current === 'REPORT') {
          e.preventDefault();
          launchShiftImmediate(Boolean(engineRef.current?.returnToEditor));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCloseTutorial, handleConfirmTutorial, handleRequestStartShift, launchShiftImmediate, transitionState]);

  // Locker & Tactical Perk handlers
  const handleLockerPreviewChange = useCallback((outfitId: string | null, paletteId: string | null) => {
    engineRef.current?.setLockerPreview(outfitId, paletteId);
  }, []);

  const handleEquipOutfit = useCallback((outfitId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (!prog.unlockedOutfits.includes(outfitId)) return;
    SFX.unlock();
    SFX.uiClick();
    prog.equippedOutfit = outfitId;
    saveProgress(prog);
    eng.rebuildLockerAvatar();
    setProgress(cloneProgressState(prog));
  }, []);

  const handleEquipPalette = useCallback((paletteId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (!prog.unlockedPalettes.includes(paletteId)) return;
    SFX.unlock();
    SFX.uiClick();
    prog.equippedPalette = paletteId;
    saveProgress(prog);
    eng.rebuildLockerAvatar();
    setProgress(cloneProgressState(prog));
  }, []);

  const handleEquipActivePerk = useCallback((perkId: ActivePerkId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (!prog.unlockedPerks.includes(perkId)) return;
    SFX.unlock();
    SFX.uiClick();
    prog.equippedActivePerk = perkId;
    saveProgress(prog);
    eng.setConfig({ activePerk: perkId });
    setConfig((prev) => ({ ...prev, activePerk: perkId }));
    setProgress(cloneProgressState(prog));
  }, []);

  const handleEquipPassivePerk = useCallback((perkId: PassivePerkId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (!prog.unlockedPerks.includes(perkId)) return;
    SFX.unlock();
    SFX.uiClick();
    prog.equippedPassivePerk = perkId;
    saveProgress(prog);
    eng.setConfig({ passivePerk: perkId });
    setConfig((prev) => ({ ...prev, passivePerk: perkId }));
    setProgress(cloneProgressState(prog));
  }, []);

  const handlePurchaseOutfit = useCallback((outfitId: string, cost: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (prog.unlockedOutfits.includes(outfitId) || prog.ap < cost) return;
    SFX.unlock();
    prog.ap -= cost;
    prog.unlockedOutfits.push(outfitId);
    prog.equippedOutfit = outfitId;
    SFX.unlockChime();
    saveProgress(prog);
    eng.rebuildLockerAvatar();
    setProgress(cloneProgressState(prog));
  }, []);

  const handlePurchasePalette = useCallback((paletteId: string, cost: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (prog.unlockedPalettes.includes(paletteId) || prog.ap < cost) return;
    SFX.unlock();
    prog.ap -= cost;
    prog.unlockedPalettes.push(paletteId);
    prog.equippedPalette = paletteId;
    SFX.unlockChime();
    saveProgress(prog);
    eng.rebuildLockerAvatar();
    setProgress(cloneProgressState(prog));
  }, []);

  const handlePurchasePerk = useCallback((perkId: PerkId, cost: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    if (prog.unlockedPerks.includes(perkId) || prog.ap < cost) return;
    SFX.unlock();
    prog.ap -= cost;
    prog.unlockedPerks.push(perkId);
    const isActive =
      perkId === 'adrenaline_overdrive' ||
      perkId === 'acoustic_shroud' ||
      perkId === 'decoy_flare' ||
      perkId === 'turbo_vent_surge';
    if (isActive) {
      prog.equippedActivePerk = perkId;
      eng.setConfig({ activePerk: perkId });
      setConfig((prev) => ({ ...prev, activePerk: perkId }));
    } else {
      prog.equippedPassivePerk = perkId;
      eng.setConfig({ passivePerk: perkId });
      setConfig((prev) => ({ ...prev, passivePerk: perkId }));
    }
    SFX.unlockChime();
    saveProgress(prog);
    setProgress(cloneProgressState(prog));
  }, []);

  // Custom 64x64 Map LocalStorage Save/Load & JSON Export/Import Handlers
  const invalidateCustomThumb = useCallback(() => {
    engineRef.current?.invalidateCustomMapThumbnail();
    setMapThumbnails((prev) => {
      if (!prev.custom) return prev;
      const next = { ...prev };
      delete next.custom;
      return next;
    });
  }, []);

  const handleRenameCustomMap = useCallback((name: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.progress.customMap.name = name;
    if (eng.world.mapId === 'custom') eng.world.name = name || 'Custom Process Facility (64×64)';
    setProgress(cloneProgressState(eng.progress));
  }, []);

  const handleSaveCustomMap = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const prog = eng.progress;
    const cleanName = (prog.customMap.name || 'Custom Process Facility').trim();
    prog.customMap.name = cleanName;
    const now = Date.now();
    const existingIdx = prog.savedCustomMaps.findIndex((s) => s.id === prog.activeCustomMapId);
    if (existingIdx >= 0) {
      prog.savedCustomMaps[existingIdx] = {
        ...prog.savedCustomMaps[existingIdx],
        name: cleanName,
        updatedAt: now,
        map: cloneBlueprint(prog.customMap),
      };
    } else {
      const id = `custom-${now}`;
      prog.savedCustomMaps.unshift({
        id,
        name: cleanName,
        updatedAt: now,
        map: cloneBlueprint(prog.customMap),
      });
      prog.activeCustomMapId = id;
    }
    invalidateCustomThumb();
    saveProgress(prog);
    setProgress(cloneProgressState(prog));
    SFX.unlockChime();
    setSaveBanner('SAVED');
    window.setTimeout(() => setSaveBanner(''), 1800);
  }, [invalidateCustomThumb]);

  const handleSaveCustomMapAsNew = useCallback(
    (name: string) => {
      const eng = engineRef.current;
      if (!eng) return;
      const prog = eng.progress;
      const now = Date.now();
      const id = `custom-${now}`;
      prog.customMap.name = name;
      prog.savedCustomMaps.unshift({
        id,
        name,
        updatedAt: now,
        map: cloneBlueprint(prog.customMap),
      });
      prog.activeCustomMapId = id;
      invalidateCustomThumb();
      saveProgress(prog);
      setProgress(cloneProgressState(prog));
      SFX.unlockChime();
    },
    [invalidateCustomThumb],
  );

  const handleLoadCustomSlot = useCallback(
    (slotId: string) => {
      const eng = engineRef.current;
      if (!eng) return;
      const slot = eng.progress.savedCustomMaps.find((s) => s.id === slotId);
      if (!slot) return;
      eng.progress.activeCustomMapId = slot.id;
      eng.loadCustomBlueprint(slot.map);
      invalidateCustomThumb();
      saveProgress(eng.progress);
      setProgress(cloneProgressState(eng.progress));
      SFX.uiClick();
    },
    [invalidateCustomThumb],
  );

  const handleDuplicateCustomSlot = useCallback((slotId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const slot = eng.progress.savedCustomMaps.find((s) => s.id === slotId);
    if (!slot) return;
    const now = Date.now();
    const copyBp = cloneBlueprint(slot.map);
    copyBp.name = `${slot.name} Copy`.slice(0, 44);
    eng.progress.savedCustomMaps.unshift({
      id: `custom-${now}`,
      name: copyBp.name,
      updatedAt: now,
      map: copyBp,
    });
    saveProgress(eng.progress);
    setProgress(cloneProgressState(eng.progress));
    SFX.uiClick();
  }, []);

  const handleDeleteCustomSlot = useCallback(
    (slotId: string) => {
      const eng = engineRef.current;
      if (!eng || eng.progress.savedCustomMaps.length <= 1) return;
      eng.progress.savedCustomMaps = eng.progress.savedCustomMaps.filter((s) => s.id !== slotId);
      if (eng.progress.activeCustomMapId === slotId) {
        const nextSlot = eng.progress.savedCustomMaps[0];
        eng.progress.activeCustomMapId = nextSlot.id;
        eng.loadCustomBlueprint(nextSlot.map);
        invalidateCustomThumb();
      }
      saveProgress(eng.progress);
      setProgress(cloneProgressState(eng.progress));
      SFX.uiClick();
    },
    [invalidateCustomThumb],
  );

  const handleExportCustomJson = useCallback((): string => {
    const eng = engineRef.current;
    if (!eng) return '';
    return serializeMapToJson(eng.progress.customMap);
  }, []);

  const handleImportCustomJson = useCallback(
    (raw: string): { ok: true; name: string } | { ok: false; error: string } => {
      const eng = engineRef.current;
      if (!eng) return { ok: false, error: 'Engine not initialized.' };
      const parsed = parseMapFromJson(raw);
      if (!parsed.ok || !parsed.map) {
        return { ok: false, error: parsed.error || 'Invalid 64×64 facility JSON.' };
      }
      const now = Date.now();
      const id = `custom-${now}`;
      eng.loadCustomBlueprint(parsed.map);
      eng.progress.savedCustomMaps.unshift({
        id,
        name: parsed.map.name,
        updatedAt: now,
        map: cloneBlueprint(parsed.map),
      });
      eng.progress.activeCustomMapId = id;
      invalidateCustomThumb();
      saveProgress(eng.progress);
      setProgress(cloneProgressState(eng.progress));
      return { ok: true, name: parsed.map.name };
    },
    [invalidateCustomThumb],
  );

  const handleEditorDragPreview = useCallback(
    (clientX: number, clientY: number, payload: EditorDragPayload | null) => {
      return engineRef.current?.previewEditorDrag(clientX, clientY, payload) ?? null;
    },
    [],
  );

  const handleEditorDragDrop = useCallback(
    (clientX: number, clientY: number, payload: EditorDragPayload) => {
      return engineRef.current?.dropEditorDrag(clientX, clientY, payload) ?? false;
    },
    [],
  );

  const handleEditorDropAtTile = useCallback(
    (tx: number, tz: number, payload: EditorDragPayload) => {
      return engineRef.current?.applyEditorAtTile(tx, tz, payload) ?? false;
    },
    [],
  );

  const handleEditorDrawOverview = useCallback(
    (canvas: HTMLCanvasElement, hoverTile: { tx: number; tz: number } | null) => {
      engineRef.current?.drawEditorOverview(canvas, hoverTile);
    },
    [],
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none bg-[#0d1218] text-[#dde7f0]">
      {/* Isolated Full-Viewport Three.js WebGL Mount */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Minecraft-Style Welcome Title Screen */}
      {gameState === 'WELCOME' && (
        <WelcomeScreen
          ap={progress.ap}
          mapId={config.mapId}
          crtOn={config.crtOn}
          muted={muted}
          musicMuted={musicMuted}
          touchControls={touchControls}
          onPlayShift={() => transitionState('SETUP', true)}
          onOpenTutorial={handleOpenTutorial}
          onOpenLocker={() => openLockerWithTab('perks')}
          onOpenEditor={() => transitionState('EDITOR')}
          onCyclePanoramaMap={handleCyclePanoramaMap}
          onToggleCrt={handleToggleCrt}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onToggleTouch={handleToggleTouch}
        />
      )}

      {/* 3-Step Shift Preparation Wizard: Role -> All-7-Maps -> Loadout, Events & Difficulty */}
      {gameState === 'SETUP' && (
        <SetupScreen
          step={setupStep}
          config={config}
          progress={progress}
          ap={progress.ap}
          previewUrls={previewUrls}
          mapThumbnails={mapThumbnails}
          muted={muted}
          musicMuted={musicMuted}
          touchControls={touchControls}
          onChangeStep={setSetupStep}
          onUpdateConfig={updateConfig}
          onEquipActivePerk={handleEquipActivePerk}
          onEquipPassivePerk={handleEquipPassivePerk}
          onSelectCustomSlot={handleLoadCustomSlot}
          onHoverMap={handleHoverMap}
          onRequestMapThumbnails={handleRequestMapThumbnails}
          onBackToWelcome={() => transitionState('WELCOME')}
          onStartShift={() => handleRequestStartShift(false)}
          onOpenTutorial={handleOpenTutorial}
          onOpenLocker={(tab) => openLockerWithTab(tab || 'perks')}
          onOpenEditor={() => transitionState('EDITOR')}
          onToggleTouch={handleToggleTouch}
          onToggleCrt={handleToggleCrt}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          onToggleShowFps={handleToggleShowFps}
        />
      )}

      {/* Playing & Paused HUD */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <GameHud
          gameState={gameState}
          config={config}
          hud={hud}
          muted={muted}
          touchControls={touchControls}
          minimapOpen={minimapOpen}
          minimapFull={minimapFull}
          minimapCanvasRef={minimapCanvasRef}
          dpadContainerRef={dpadContainerRef}
          dpadActive={dpadActive}
          onToggleMinimap={() => {
            setMinimapOpen((v) => !v);
            SFX.uiClick();
          }}
          onToggleMinimapFull={() => {
            setMinimapFull((v) => !v);
            SFX.uiClick();
          }}
          onCycleCamera={handleCycleCamera}
          onAdjustZoom={(delta) => engineRef.current?.adjustThirdPersonZoom(delta)}
          onToggleTouch={handleToggleTouch}
          onToggleCrt={handleToggleCrt}
          onToggleMute={handleToggleMute}
          onTogglePause={() => {
            const willPause = gameState !== 'PAUSED';
            SFX.pauseToggle(willPause);
            transitionState(willPause ? 'PAUSED' : 'PLAYING');
          }}
          onInteract={() => engineRef.current?.performProximityInteract()}
          onJump={() => engineRef.current?.triggerJump()}
          onSprintHeld={(held) => engineRef.current?.setSprintHeld(held)}
          onTriggerPulse={() => engineRef.current?.triggerPulse()}
          onTriggerStun={() => engineRef.current?.triggerStun()}
          onTriggerPerk={() => engineRef.current?.triggerPerk()}
          onCycleSpectate={(delta) => engineRef.current?.cycleSpectate(delta)}
          onTakeControl={() => engineRef.current?.takeOverSpectated()}
          onDpadPointerDown={handleDpadPointerDown}
          onDpadPointerMove={handleDpadPointerMove}
          onDpadPointerEnd={handleDpadPointerEnd}
        />
      )}

      {/* 3D Character Locker & Tactical Perks Armory */}
      {gameState === 'LOCKER' && (
        <LockerScreen
          progress={progress}
          lockerRole={lockerRole}
          initialTab={lockerTab}
          onToggleRole={() => {
            const next: Role = lockerRole === 'hider' ? 'seeker' : 'hider';
            setLockerRole(next);
            engineRef.current?.setLockerPreviewRole(next);
            SFX.uiClick();
          }}
          onSpin={(d) => engineRef.current?.spinLockerAvatar(d)}
          onPreviewChange={handleLockerPreviewChange}
          onEquipOutfit={handleEquipOutfit}
          onEquipPalette={handleEquipPalette}
          onEquipActivePerk={handleEquipActivePerk}
          onEquipPassivePerk={handleEquipPassivePerk}
          onPurchaseOutfit={handlePurchaseOutfit}
          onPurchasePalette={handlePurchasePalette}
          onPurchasePerk={handlePurchasePerk}
          onBackToSetup={() => transitionState('SETUP')}
        />
      )}

      {/* 64x64 2-Floor Drag-and-Drop 3D Voxel Level Editor */}
      {gameState === 'EDITOR' && (
        <LevelEditorScreen
          editorFloor={editorFloor}
          editorBrush={editorBrush}
          editorUpperBrush={editorUpperBrush}
          editorSpawnTool={editorSpawnTool}
          editorBeltDir={editorBeltDir}
          editorValid={editorValid}
          editorPaletteOpen={editorPaletteOpen}
          saveBanner={saveBanner}
          hoverCoord={hud.hoverCoord}
          role={config.role}
          mapName={progress.customMap.name}
          savedMaps={progress.savedCustomMaps}
          activeSavedMapId={progress.activeCustomMapId}
          previewUrls={previewUrls}
          upperPreviewUrls={upperPreviewUrls}
          onTogglePalette={() => setEditorPaletteOpen((v) => !v)}
          onSelectFloor={(f) => {
            setEditorFloor(f);
            engineRef.current?.setEditorFloor(f);
            if (f === 1) {
              setEditorSpawnTool(null);
              engineRef.current?.setEditorSpawnTool(null);
            }
          }}
          onSelectBrush={(tile) => {
            setEditorSpawnTool(null);
            engineRef.current?.setEditorSpawnTool(null);
            setEditorBrush(tile);
            if (engineRef.current) engineRef.current.editorBrush = tile;
            SFX.uiClick();
          }}
          onSelectUpperBrush={(ut) => {
            setEditorSpawnTool(null);
            engineRef.current?.setEditorSpawnTool(null);
            setEditorUpperBrush(ut);
            engineRef.current?.setEditorUpperBrush(ut);
            SFX.uiClick();
          }}
          onSelectSpawnTool={(r) => {
            setEditorSpawnTool(r);
            engineRef.current?.setEditorSpawnTool(r);
            if (r) setEditorFloor(0);
            SFX.uiClick();
          }}
          onLoadTemplate={(tpl) => {
            engineRef.current?.loadEditorTemplate(tpl);
            if (engineRef.current) {
              setProgress(cloneProgressState(engineRef.current.progress));
            }
          }}
          onRotateBeltDir={() => {
            const next = (editorBeltDir + 1) % 4;
            setEditorBeltDir(next);
            if (engineRef.current) engineRef.current.editorBeltDir = next;
            SFX.uiClick();
          }}
          onToggleRole={() => updateConfig({ role: config.role === 'hider' ? 'seeker' : 'hider' })}
          onRenameMap={handleRenameCustomMap}
          onSave={handleSaveCustomMap}
          onSaveAsNew={handleSaveCustomMapAsNew}
          onLoadSavedMap={handleLoadCustomSlot}
          onDuplicateSavedMap={handleDuplicateCustomSlot}
          onDeleteSavedMap={handleDeleteCustomSlot}
          onExportJson={handleExportCustomJson}
          onImportJson={handleImportCustomJson}
          onDragPreview={handleEditorDragPreview}
          onDragDrop={handleEditorDragDrop}
          onDropAtTile={handleEditorDropAtTile}
          onJumpCamera={(tx, tz) => engineRef.current?.jumpEditorCameraTo(tx, tz)}
          onDrawOverview={handleEditorDrawOverview}
          onTestPlay={() => handleRequestStartShift(true)}
          onBackToSetup={() => transitionState('SETUP')}
          onZoom={(d) => engineRef.current?.zoomEditorCamera(d)}
          onRotate={(s) => engineRef.current?.rotateEditorCamera(s)}
          onPan={(r, u) => engineRef.current?.panEditorCamera(r, u)}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'PAUSED' && (
        <PauseModal
          returnToEditor={Boolean(engineRef.current?.returnToEditor)}
          graphicsQuality={config.graphicsQuality ?? 'medium'}
          showFps={Boolean(config.showFps)}
          onChangeGraphicsQuality={handleChangeGraphicsQuality}
          onToggleShowFps={handleToggleShowFps}
          onResume={() => transitionState('PLAYING')}
          onOpenTutorial={handleOpenTutorial}
          onRestart={() => launchShiftImmediate(Boolean(engineRef.current?.returnToEditor))}
          onReturnToEditor={() => transitionState('EDITOR')}
          onExitToSetup={() => transitionState('SETUP')}
          onExitToWelcome={() => transitionState('WELCOME')}
        />
      )}

      {/* End-of-Shift Telemetry Report */}
      {gameState === 'REPORT' && report && (
        <ReportModal
          report={report}
          onOpenLocker={() => openLockerWithTab('perks')}
          onBackToSetup={() => transitionState('SETUP')}
          onBackToEditor={() => transitionState('EDITOR')}
          onPlayAgain={() => launchShiftImmediate(report.fromEditor)}
        />
      )}

      {/* Pre-Game Controls Tutorial Overlay */}
      {tutorialOpen && (
        <TutorialOverlay
          initialTab={touchControls ? 'touch' : 'desktop'}
          launchMode={pendingStartFromEditor !== null}
          onConfirm={handleConfirmTutorial}
          onClose={handleCloseTutorial}
        />
      )}

      {/* Optional FPS / Draw-Call Readout (off by default, toggled in Setup or Pause) */}
      {config.showFps && perf && (
        <div
          aria-live="off"
          className="pointer-events-none fixed bottom-2 left-2 z-40 px-2.5 py-1 bg-[#0b1117]/92 border border-[#3a5268] font-mono-num text-[11px] font-bold tracking-wider flex items-center gap-2.5 text-[#dce8f5]"
        >
          <span
            className={
              perf.fps >= 50 ? 'text-[#39e58c]' : perf.fps >= 30 ? 'text-[#f5a623]' : 'text-[#ff4d4f]'
            }
          >
            {perf.fps} FPS
          </span>
          <span className="text-[#9bb0c4]">{perf.frameMs.toFixed(1)} ms</span>
          <span className="text-[#5ce1e6]">{perf.drawCalls} DC</span>
        </div>
      )}

      {/* Subtle Toggleable CRT Scanline Overlay */}
      {config.crtOn && <div className="pointer-events-none fixed inset-0 z-50 crt-scanlines" />}
    </div>
  );
}
