import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SFX } from '../game/audio';
import {
  DIRS,
  EditorDragPayload,
  GRID,
  Role,
  SavedCustomMap,
  TileType,
  UpperTileType,
} from '../game/types';
import { EDITOR_TOOL_GROUPS, UPPER_EDITOR_TOOLS } from './uiData';

interface LevelEditorScreenProps {
  editorFloor: 0 | 1;
  editorBrush: TileType;
  editorUpperBrush: UpperTileType;
  editorSpawnTool: Role | null;
  editorBeltDir: number;
  editorValid: boolean;
  editorPaletteOpen: boolean;
  saveBanner: string;
  hoverCoord: string;
  role: Role;
  mapName: string;
  savedMaps: SavedCustomMap[];
  activeSavedMapId: string | null;
  previewUrls: Record<number, string>;
  upperPreviewUrls: Record<number, string>;
  onTogglePalette: () => void;
  onSelectFloor: (floor: 0 | 1) => void;
  onSelectBrush: (tile: TileType) => void;
  onSelectUpperBrush: (ut: UpperTileType) => void;
  onSelectSpawnTool: (role: Role | null) => void;
  onLoadTemplate: (tpl: 'blank' | 'chem' | 'ammonia' | 'petrochem' | 'food' | 'noodle' | 'dairy') => void;
  onRotateBeltDir: () => void;
  onToggleRole: () => void;
  onRenameMap: (name: string) => void;
  onSave: () => void;
  onSaveAsNew: (name: string) => void;
  onLoadSavedMap: (slotId: string) => void;
  onDuplicateSavedMap: (slotId: string) => void;
  onDeleteSavedMap: (slotId: string) => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: true; name: string } | { ok: false; error: string };
  onDragPreview: (clientX: number, clientY: number, payload: EditorDragPayload | null) => { tx: number; tz: number } | null;
  onDragDrop: (clientX: number, clientY: number, payload: EditorDragPayload) => boolean;
  onDropAtTile: (tx: number, tz: number, payload: EditorDragPayload) => boolean;
  onJumpCamera: (tx: number, tz: number) => void;
  onDrawOverview: (canvas: HTMLCanvasElement, hoverTile: { tx: number; tz: number } | null) => void;
  onTestPlay: () => void;
  onBackToSetup: () => void;
  onZoom: (delta: number) => void;
  onRotate: (steps: number) => void;
  onPan: (right: number, up: number) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  clientX: number;
  clientY: number;
  active: boolean;
  payload: EditorDragPayload;
  label: string;
  iconUrl?: string;
  accent: string;
  snapTile: { tx: number; tz: number } | null;
}

export const LevelEditorScreen: React.FC<LevelEditorScreenProps> = ({
  editorFloor,
  editorBrush,
  editorUpperBrush,
  editorSpawnTool,
  editorBeltDir,
  editorValid,
  editorPaletteOpen,
  saveBanner,
  hoverCoord,
  role,
  mapName,
  savedMaps,
  activeSavedMapId,
  previewUrls,
  upperPreviewUrls,
  onTogglePalette,
  onSelectFloor,
  onSelectBrush,
  onSelectUpperBrush,
  onSelectSpawnTool,
  onLoadTemplate,
  onRotateBeltDir,
  onToggleRole,
  onRenameMap,
  onSave,
  onSaveAsNew,
  onLoadSavedMap,
  onDuplicateSavedMap,
  onDeleteSavedMap,
  onExportJson,
  onImportJson,
  onDragPreview,
  onDragDrop,
  onDropAtTile,
  onJumpCamera,
  onDrawOverview,
  onTestPlay,
  onBackToSetup,
  onZoom,
  onRotate,
  onPan,
}) => {
  const [modal, setModal] = useState<'none' | 'maps' | 'json'>('none');
  const [newSlotName, setNewSlotName] = useState<string>('');
  const [exportText, setExportText] = useState<string>('');
  const [importText, setImportText] = useState<string>('');
  const [copyBanner, setCopyBanner] = useState<string>('');
  const [importStatus, setImportStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [overviewHover, setOverviewHover] = useState<{ tx: number; tz: number } | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const overviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overviewPanningRef = useRef<boolean>(false);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = dragState;

  // Refresh the 64x64 top-down overview canvas smoothly
  useEffect(() => {
    const paint = () => {
      if (overviewCanvasRef.current) {
        onDrawOverview(overviewCanvasRef.current, overviewHover);
      }
    };
    paint();
    const id = window.setInterval(paint, 100);
    return () => window.clearInterval(id);
  }, [onDrawOverview, overviewHover]);

  // Helper to convert client coordinates to 64x64 tile if hovering over the 2D overview canvas
  const getOverviewTileFromClient = useCallback((clientX: number, clientY: number): { tx: number; tz: number } | null => {
    const cv = overviewCanvasRef.current;
    if (!cv) return null;
    const rect = cv.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const tx = Math.max(0, Math.min(GRID - 1, Math.floor(((clientX - rect.left) / rect.width) * GRID)));
    const tz = Math.max(0, Math.min(GRID - 1, Math.floor(((clientY - rect.top) / rect.height) * GRID)));
    return { tx, tz };
  }, []);

  // Pointer-driven Drag-and-Drop lifecycle across both the 3D viewport & 64x64 overview
  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const active = cur.active || dist >= 6;
      if (!active) return;

      const ovHit = getOverviewTileFromClient(e.clientX, e.clientY);
      let snapTile: { tx: number; tz: number } | null = ovHit;
      if (ovHit) {
        setOverviewHover(ovHit);
        onDragPreview(e.clientX, e.clientY, null);
      } else {
        setOverviewHover(null);
        snapTile = onDragPreview(e.clientX, e.clientY, cur.payload);
      }

      setDragState({
        ...cur,
        active: true,
        clientX: e.clientX,
        clientY: e.clientY,
        snapTile,
      });
    };

    const handleUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      setDragState(null);
      setOverviewHover(null);

      if (cur.active) {
        const ovHit = getOverviewTileFromClient(e.clientX, e.clientY);
        onDragPreview(e.clientX, e.clientY, null);
        if (ovHit) {
          onDropAtTile(ovHit.tx, ovHit.tz, cur.payload);
        } else {
          onDragDrop(e.clientX, e.clientY, cur.payload);
        }
      } else {
        // Short click (<6px movement) selects the tool for continuous click/drag painting
        if (cur.payload.kind === 'spawn') {
          onSelectSpawnTool(cur.payload.role);
        } else if (cur.payload.kind === 'ground') {
          onSelectSpawnTool(null);
          onSelectBrush(cur.payload.tile);
        } else {
          onSelectSpawnTool(null);
          onSelectUpperBrush(cur.payload.upperTile);
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [
    dragState !== null,
    getOverviewTileFromClient,
    onDragDrop,
    onDragPreview,
    onDropAtTile,
    onSelectBrush,
    onSelectSpawnTool,
    onSelectUpperBrush,
  ]);

  const startPaletteDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    payload: EditorDragPayload,
    label: string,
    accent: string,
    iconUrl?: string,
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setDragState({
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      clientX: e.clientX,
      clientY: e.clientY,
      active: false,
      payload,
      label,
      iconUrl,
      accent,
      snapTile: null,
    });
  };

  const openJsonModal = () => {
    setExportText(onExportJson());
    setImportStatus(null);
    setCopyBanner('');
    setModal('json');
    SFX.unlock();
    SFX.uiClick();
  };

  const openMapsModal = () => {
    setNewSlotName(`${mapName || 'Custom Facility'} Copy`);
    setModal('maps');
    SFX.unlock();
    SFX.uiClick();
  };

  const handleCopyJson = async () => {
    const txt = exportText || onExportJson();
    try {
      await navigator.clipboard.writeText(txt);
      setCopyBanner('COPIED');
      SFX.unlockChime();
    } catch {
      setCopyBanner('SELECT & COPY');
    }
    window.setTimeout(() => setCopyBanner(''), 2000);
  };

  const handleDownloadJson = () => {
    const txt = exportText || onExportJson();
    const blob = new Blob([txt], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (mapName || 'hse_facility_64x64').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.href = url;
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    SFX.uiClick();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      setImportStatus(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRunImport = () => {
    const res = onImportJson(importText);
    if (res.ok) {
      setImportStatus({ kind: 'ok', text: `Imported 64×64 facility "${res.name}" and saved to local storage.` });
      setExportText(onExportJson());
      SFX.unlockChime();
    } else {
      setImportStatus({ kind: 'err', text: res.error });
      SFX.uiClick();
    }
  };

  return (
    <>
      {/* Top Editor Bar */}
      <header
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed top-0 left-0 right-0 z-20 bg-[#111922]/96 border-b-2 border-[#36495c] px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5"
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={onTogglePalette}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold bg-[#1d2b38] border-2 border-[#5ce1e6] text-[#c4fbff] cursor-pointer"
          >
            {editorPaletteOpen ? 'Hide Tools' : 'Tools'}
          </button>

          {/* 2-Floor Layer Switcher */}
          <div className="flex items-stretch border-2 border-[#5ce1e6] bg-[#0e161f]">
            <button
              onClick={() => onSelectFloor(0)}
              className={`px-2.5 py-1.5 min-h-[34px] text-xs font-display font-bold uppercase cursor-pointer ${
                editorFloor === 0 ? 'bg-[#39e58c] text-[#0d1218]' : 'text-[#9bb0c4] hover:bg-[#1a2736]'
              }`}
              title="Edit Ground Floor (F0) terrain, equipment, ponds & stairs [L]"
            >
              F0 Ground
            </button>
            <button
              onClick={() => onSelectFloor(1)}
              className={`px-2.5 py-1.5 min-h-[34px] text-xs font-display font-bold uppercase cursor-pointer ${
                editorFloor === 1 ? 'bg-[#5ce1e6] text-[#0d1218]' : 'text-[#9bb0c4] hover:bg-[#1a2736]'
              }`}
              title="Edit Elevated Catwalk Floor (F1) platforms & fixtures [L]"
            >
              F1 Catwalk
            </button>
          </div>

          {/* Editable 64x64 Facility Name */}
          <input
            type="text"
            aria-label="Custom facility name"
            value={mapName}
            maxLength={44}
            onChange={(e) => onRenameMap(e.target.value)}
            placeholder="Facility Name (64×64)"
            className="px-2.5 py-1.5 min-h-[38px] w-40 sm:w-48 text-xs font-bold bg-[#0c131b] border-2 border-[#36495c] focus:border-[#f5a623] text-[#eef5fb] outline-none"
          />

          <select
            aria-label="Load plant template"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value as
                | ''
                | 'blank'
                | 'chem'
                | 'ammonia'
                | 'petrochem'
                | 'food'
                | 'noodle'
                | 'dairy';
              if (val) {
                onLoadTemplate(val);
                e.target.value = '';
              }
            }}
            className="px-2 py-1.5 min-h-[38px] text-xs font-bold bg-[#1a2530] hover:bg-[#253545] border-2 border-[#36495c] text-[#dde7f0] cursor-pointer"
          >
            <option value="" disabled>
              Template…
            </option>
            <option value="blank">Blank 64×64 Yard</option>
            <option value="chem">Oil &amp; Gas Refinery</option>
            <option value="ammonia">Green Ammonia Plant</option>
            <option value="petrochem">Petrochemical Plant</option>
            <option value="food">Instant Coffee Plant</option>
            <option value="noodle">Instant Noodle Factory</option>
            <option value="dairy">Dairy Factory &amp; Farm</option>
          </select>

          <button
            onClick={onRotateBeltDir}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold bg-[#22303e] hover:bg-[#2d3f52] border-2 border-[#f5a623] text-[#ffd894] cursor-pointer"
            title="Rotate direction for Stairs and Conveyor Belts (T)"
          >
            [T] Dir {DIRS[editorBeltDir].arrow}
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={openMapsModal}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold uppercase bg-[#182532] hover:bg-[#233547] border-2 border-[#536e88] text-[#dce8f5] cursor-pointer"
            title="Manage saved 64×64 custom layouts in local storage"
          >
            Maps ({savedMaps.length})
          </button>
          <button
            onClick={openJsonModal}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold uppercase bg-[#162936] hover:bg-[#1f3b4d] border-2 border-[#5ce1e6] text-[#c7fbff] cursor-pointer"
            title="Export or import 64×64 map layout via JSON string"
          >
            JSON
          </button>
          <button
            onClick={onToggleRole}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold bg-[#1a2530] hover:bg-[#253545] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
          >
            {role === 'hider' ? 'Hider 5v1' : 'Seeker 1v5'}
          </button>
          <button
            onClick={onSave}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold uppercase bg-[#1a2f26] hover:bg-[#224234] border-2 border-[#39e58c] text-[#c4ffe0] cursor-pointer"
          >
            {saveBanner || 'Save'}
          </button>
          <button
            onClick={onTestPlay}
            disabled={!editorValid}
            className={`px-3 py-1.5 min-h-[38px] text-xs font-display font-bold uppercase border-2 cursor-pointer ${
              editorValid
                ? 'bg-[#f5a623] hover:bg-[#ffb842] border-[#ffe0a3] text-[#0d1218]'
                : 'bg-[#2a191a] border-[#ff4d4f] text-[#ffb3b4] cursor-not-allowed'
            }`}
          >
            Test Play
          </button>
          <button
            onClick={onBackToSetup}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold bg-[#233140] hover:bg-[#2f4256] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
          >
            Setup
          </button>
        </div>
      </header>

      {/* Left Collapsible Drag-and-Drop 64x64 Equipment & Spawn Palette */}
      {editorPaletteOpen && (
        <aside
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed top-16 left-2.5 bottom-12 z-20 w-60 bg-[#111922]/96 border-2 border-[#36495c] p-2 overflow-y-auto space-y-2.5"
        >
          <div className="px-2 py-1.5 bg-[#0c141d] border border-[#2d4459] text-[10px] text-[#9ec2da] leading-snug">
            <strong className="text-[#f5a623]">Drag &amp; Drop</strong> any item onto the 3D plant
            or 64×64 overview, or <strong className="text-[#5ce1e6]">click</strong> to brush-paint.
          </div>

          {editorFloor === 1 ? (
            <div className="space-y-1">
              <div className="px-1 pt-0.5 text-[10px] font-display font-bold uppercase tracking-widest text-[#5ce1e6] border-b border-[#2b3c4d] pb-0.5">
                Floor 1 Elevated Catwalks
              </div>
              {UPPER_EDITOR_TOOLS.map((tool) => (
                <button
                  key={tool.tile}
                  type="button"
                  onPointerDown={(e) =>
                    startPaletteDrag(
                      e,
                      { kind: 'upper', upperTile: tool.tile, label: tool.label },
                      tool.label,
                      '#5ce1e6',
                      upperPreviewUrls[tool.tile],
                    )
                  }
                  style={{ touchAction: 'none' }}
                  className={`w-full p-1.5 min-h-[42px] border-2 flex items-center gap-2 text-left cursor-grab active:cursor-grabbing ${
                    !editorSpawnTool && editorUpperBrush === tool.tile
                      ? 'bg-[#1a333d] border-[#5ce1e6] text-white'
                      : 'bg-[#10171f] hover:bg-[#192430] border-[#283847] text-[#a9bdd0]'
                  }`}
                >
                  {upperPreviewUrls[tool.tile] ? (
                    <img
                      src={upperPreviewUrls[tool.tile]}
                      alt={tool.label}
                      draggable={false}
                      className="w-7 h-7 border border-[#536e88] shrink-0 pointer-events-none"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <div className="w-7 h-7 bg-[#233140] border border-[#536e88] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold leading-tight truncate">{tool.label}</div>
                    <div className="text-[10px] text-[#8fa4b8] leading-tight">{tool.short}</div>
                  </div>
                </button>
              ))}
              <div className="mt-2 p-2 bg-[#0e161f] border border-[#2b3c4d] text-[10px] text-[#8fa4b8] leading-snug">
                Place <span className="text-[#f5a623] font-bold">Steel Stairs</span> on F0 pointing toward an F1
                Catwalk deck to auto-open the safety railing at the top landing.
              </div>
            </div>
          ) : (
            <>
              {/* Dedicated Spawn Point Placement Tools (Drag or Click) */}
              <div className="space-y-1">
                <div className="px-1 pt-0.5 text-[10px] font-display font-bold uppercase tracking-widest text-[#39e58c] border-b border-[#2b3c4d] pb-0.5">
                  Spawn Beacons (Drag or Click)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onPointerDown={(e) =>
                      startPaletteDrag(
                        e,
                        { kind: 'spawn', role: 'seeker', label: 'Seeker Spawn' },
                        'Seeker Spawn',
                        '#ff4d4f',
                      )
                    }
                    style={{ touchAction: 'none' }}
                    className={`p-1.5 border-2 text-left cursor-grab active:cursor-grabbing ${
                      editorSpawnTool === 'seeker'
                        ? 'bg-[#361619] border-[#ff4d4f] text-white'
                        : 'bg-[#10171f] hover:bg-[#1d222c] border-[#3c2d32] text-[#f2c4c4]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#ff4d4f] border border-[#ffd6d6] shrink-0" />
                      <span className="text-[11px] font-bold leading-tight">Seeker</span>
                    </div>
                    <div className="text-[9px] text-[#b49696] mt-0.5">Inspector Start</div>
                  </button>

                  <button
                    type="button"
                    onPointerDown={(e) =>
                      startPaletteDrag(
                        e,
                        { kind: 'spawn', role: 'hider', label: 'Hider Spawn' },
                        'Hider Spawn',
                        '#39e58c',
                      )
                    }
                    style={{ touchAction: 'none' }}
                    className={`p-1.5 border-2 text-left cursor-grab active:cursor-grabbing ${
                      editorSpawnTool === 'hider'
                        ? 'bg-[#122d22] border-[#39e58c] text-white'
                        : 'bg-[#10171f] hover:bg-[#192824] border-[#273d36] text-[#c2f2dc]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#39e58c] border border-[#d4fff0] shrink-0" />
                      <span className="text-[11px] font-bold leading-tight">Hider</span>
                    </div>
                    <div className="text-[9px] text-[#8ebaa6] mt-0.5">Squad Start</div>
                  </button>
                </div>
              </div>

              {EDITOR_TOOL_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="px-1 pt-0.5 text-[10px] font-display font-bold uppercase tracking-widest text-[#f5a623] border-b border-[#2b3c4d] pb-0.5">
                    {group.title}
                  </div>
                  {group.items.map((tool) => (
                    <button
                      key={tool.tile}
                      type="button"
                      onPointerDown={(e) =>
                        startPaletteDrag(
                          e,
                          { kind: 'ground', tile: tool.tile, label: tool.label },
                          tool.label,
                          '#f5a623',
                          previewUrls[tool.tile],
                        )
                      }
                      style={{ touchAction: 'none' }}
                      className={`w-full p-1.5 min-h-[40px] border-2 flex items-center gap-2 text-left cursor-grab active:cursor-grabbing ${
                        !editorSpawnTool && editorBrush === tool.tile
                          ? 'bg-[#223445] border-[#f5a623] text-white'
                          : 'bg-[#10171f] hover:bg-[#192430] border-[#283847] text-[#a9bdd0]'
                      }`}
                    >
                      {previewUrls[tool.tile] ? (
                        <img
                          src={previewUrls[tool.tile]}
                          alt={tool.label}
                          draggable={false}
                          className="w-7 h-7 border border-[#536e88] shrink-0 pointer-events-none"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <div className="w-7 h-7 bg-[#233140] border border-[#536e88] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold leading-tight truncate">{tool.label}</div>
                        <div className="text-[10px] text-[#8fa4b8] leading-tight">{tool.short}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </>
          )}
        </aside>
      )}

      {/* Floating Cursor Drag-and-Drop Preview Badge */}
      {dragState && dragState.active && (
        <div
          className="pointer-events-none fixed z-50 px-2.5 py-1.5 bg-[#0e161f]/95 border-2 flex items-center gap-2 shadow-2xl"
          style={{
            left: dragState.clientX + 14,
            top: dragState.clientY + 14,
            borderColor: dragState.accent,
          }}
        >
          {dragState.iconUrl ? (
            <img
              src={dragState.iconUrl}
              alt=""
              className="w-6 h-6 border border-[#536e88]"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <span className="w-4 h-4 border border-white/60" style={{ backgroundColor: dragState.accent }} />
          )}
          <div>
            <div className="text-[11px] font-bold text-[#f2f7fc] leading-tight">{dragState.label}</div>
            <div className="font-mono-num text-[10px] text-[#9ec2da]">
              {dragState.snapTile
                ? `DROP AT (${dragState.snapTile.tx}, ${dragState.snapTile.tz})`
                : 'DRAG ONTO 64×64 GRID'}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Right Interactive 64x64 Overview Minimap + Camera Pan / Zoom / Orbit Pad */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed bottom-12 right-3 z-20 flex flex-col items-end gap-1.5"
      >
        {/* 64x64 Top-Down Overview (Click/Drag to Jump Camera, or Drop Tiles Here) */}
        <div className="bg-[#0d141c]/95 border-2 border-[#465f77] p-1.5 w-[156px]">
          <div className="flex items-center justify-between text-[9px] font-mono-num uppercase tracking-wider text-[#9bb0c4] mb-1">
            <span className="text-[#f5a623] font-bold">64×64 OVERVIEW</span>
            <span>CLICK PAN</span>
          </div>
          <canvas
            ref={overviewCanvasRef}
            width={144}
            height={144}
            onPointerDown={(e) => {
              e.stopPropagation();
              overviewPanningRef.current = true;
              const hit = getOverviewTileFromClient(e.clientX, e.clientY);
              if (hit) {
                setOverviewHover(hit);
                onJumpCamera(hit.tx, hit.tz);
              }
            }}
            onPointerMove={(e) => {
              const hit = getOverviewTileFromClient(e.clientX, e.clientY);
              setOverviewHover(hit);
              if (overviewPanningRef.current && hit) {
                onJumpCamera(hit.tx, hit.tz);
              }
            }}
            onPointerUp={() => {
              overviewPanningRef.current = false;
            }}
            onPointerLeave={() => {
              overviewPanningRef.current = false;
              setOverviewHover(null);
            }}
            className="w-full aspect-square block border border-[#2c4054] cursor-crosshair"
            style={{ imageRendering: 'pixelated', touchAction: 'none' }}
          />
          <div className="mt-1 flex items-center justify-between text-[8px] font-mono-num text-[#879eb3] uppercase">
            <span className="text-[#ff7878]">Red:Seeker</span>
            <span className="text-[#39e58c]">Grn:Hider</span>
            <span className="text-[#f5a623]">Box:Cam</span>
          </div>
        </div>

        <div className="flex gap-1">
          <button
            onClick={() => onZoom(-0.2)}
            className="w-9 h-9 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Zoom In (+)"
          >
            +
          </button>
          <button
            onClick={() => onZoom(0.2)}
            className="w-9 h-9 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Zoom Out (-)"
          >
            −
          </button>
          <button
            onClick={() => onRotate(-1)}
            className="w-9 h-9 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Rotate CCW (Q)"
          >
            ↺
          </button>
          <button
            onClick={() => onRotate(1)}
            className="w-9 h-9 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Rotate CW (E)"
          >
            ↻
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1 bg-[#121a23]/92 border-2 border-[#36495c] p-1">
          <div />
          <button
            onClick={() => onPan(0, 1)}
            className="w-8 h-8 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ▲
          </button>
          <div />
          <button
            onClick={() => onPan(-1, 0)}
            className="w-8 h-8 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ◀
          </button>
          <div className="w-8 h-8 flex items-center justify-center text-[8px] text-[#8fa4b8] font-bold">
            PAN
          </div>
          <button
            onClick={() => onPan(1, 0)}
            className="w-8 h-8 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ▶
          </button>
          <div />
          <button
            onClick={() => onPan(0, -1)}
            className="w-8 h-8 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ▼
          </button>
          <div />
        </div>
      </div>

      {/* Bottom Validation & Coord Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-20 bg-[#111922]/95 border-t-2 border-[#36495c] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
        <div className="text-[#9bb0c4] truncate">
          64×64 2-Floor Editor · Drag-and-Drop or Tap/Drag Paint · Right-Click: Erase · [L] F0/F1 · [T] Dir · WASD Pan
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[#dde7f0] font-mono-num font-bold">TILE {hoverCoord}</span>
          <span
            className={`px-2 py-0.5 font-bold uppercase border ${
              editorValid
                ? 'bg-[#10261c] border-[#39e58c] text-[#9effcb]'
                : 'bg-[#3d1416] border-[#ff4d4f] text-[#ffb3b4]'
            }`}
          >
            {editorValid ? 'PATH VALID' : 'BLOCKED'}
          </span>
        </div>
      </footer>

      {/* Saved 64x64 Facilities Manager Modal (localStorage) */}
      {modal === 'maps' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-40 bg-[#080d12]/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl bg-[#111a24] border-2 border-[#f5a623] shadow-2xl flex flex-col max-h-[85vh]">
            <div className="px-4 py-3 border-b border-[#2c3e50] bg-[#0d141c] flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f5a623]">
                  LOCAL STORAGE FACILITY SLOTS (64×64)
                </div>
                <h3 className="font-display text-lg font-bold text-[#f2f7fc]">
                  SAVED CUSTOM FACILITIES
                </h3>
              </div>
              <button
                onClick={() => setModal('none')}
                className="px-3 py-1.5 text-xs font-bold uppercase bg-[#1a2530] hover:bg-[#253545] border border-[#4c657d] text-[#dce7f2] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              {/* Save As New Slot */}
              <div className="bg-[#0b121a] border border-[#2c4054] p-3 space-y-2">
                <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#5ce1e6]">
                  Save Current 64×64 Layout as New Slot
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSlotName}
                    maxLength={44}
                    onChange={(e) => setNewSlotName(e.target.value)}
                    placeholder="New custom facility name…"
                    className="flex-1 px-2.5 py-2 text-xs bg-[#111a24] border border-[#3a5269] text-[#eef5fb] outline-none"
                  />
                  <button
                    onClick={() => {
                      const trimmed = newSlotName.trim() || 'Custom Process Plant';
                      onSaveAsNew(trimmed);
                      setNewSlotName('');
                    }}
                    className="px-3.5 py-2 text-xs font-display font-bold uppercase bg-[#173024] hover:bg-[#214534] border-2 border-[#39e58c] text-[#c4ffe0] cursor-pointer shrink-0"
                  >
                    Save New Slot
                  </button>
                </div>
              </div>

              {/* Saved Slots List */}
              <div className="space-y-2">
                {savedMaps.map((slot) => {
                  const isActive = slot.id === activeSavedMapId;
                  return (
                    <div
                      key={slot.id}
                      className={`p-3 border-2 flex flex-wrap items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-[#152836] border-[#5ce1e6]'
                          : 'bg-[#0d151e] border-[#2c3f52]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#eef5fb] truncate">
                          {slot.name} {isActive ? '· ACTIVE' : ''}
                        </div>
                        <div className="font-mono-num text-[10px] text-[#8ba3b8]">
                          64×64 · Updated {new Date(slot.updatedAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            onLoadSavedMap(slot.id);
                            setModal('none');
                          }}
                          className="px-2.5 py-1.5 text-[11px] font-bold uppercase bg-[#1a3026] hover:bg-[#244435] border border-[#39e58c] text-[#c4ffe0] cursor-pointer"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => onDuplicateSavedMap(slot.id)}
                          className="px-2.5 py-1.5 text-[11px] font-bold uppercase bg-[#1a2531] hover:bg-[#243445] border border-[#4c657d] text-[#dce7f2] cursor-pointer"
                        >
                          Duplicate
                        </button>
                        <button
                          onClick={() => onDeleteSavedMap(slot.id)}
                          disabled={savedMaps.length <= 1}
                          className={`px-2.5 py-1.5 text-[11px] font-bold uppercase border ${
                            savedMaps.length > 1
                              ? 'bg-[#331618] hover:bg-[#471d20] border-[#ff4d4f] text-[#ffb8b9] cursor-pointer'
                              : 'bg-[#151b22] border-[#2b3744] text-[#607385] cursor-not-allowed'
                          }`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 64x64 JSON Export & Import Modal */}
      {modal === 'json' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-40 bg-[#080d12]/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl bg-[#111a24] border-2 border-[#5ce1e6] shadow-2xl flex flex-col max-h-[88vh]">
            <div className="px-4 py-3 border-b border-[#2c3e50] bg-[#0d141c] flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5ce1e6]">
                  64×64 LEVEL CODE EXCHANGE
                </div>
                <h3 className="font-display text-lg font-bold text-[#f2f7fc]">
                  EXPORT &amp; IMPORT JSON MAP
                </h3>
              </div>
              <button
                onClick={() => setModal('none')}
                className="px-3 py-1.5 text-xs font-bold uppercase bg-[#1a2530] hover:bg-[#253545] border border-[#4c657d] text-[#dce7f2] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              {/* Export */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-display font-bold uppercase tracking-wider text-[#f5a623]">
                    Export Current 64×64 Map JSON
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyJson}
                      className="px-3 py-1.5 text-xs font-bold uppercase bg-[#1f2e3d] hover:bg-[#2a3f54] border border-[#5ce1e6] text-[#c7fbff] cursor-pointer"
                    >
                      {copyBanner || 'Copy JSON'}
                    </button>
                    <button
                      onClick={handleDownloadJson}
                      className="px-3 py-1.5 text-xs font-bold uppercase bg-[#182c23] hover:bg-[#224032] border border-[#39e58c] text-[#c4ffe0] cursor-pointer"
                    >
                      Download .json
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  rows={5}
                  value={exportText}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full p-2.5 text-[11px] font-mono-num bg-[#0b1118] border border-[#32465a] text-[#b9d3e8] resize-none outline-none"
                />
              </div>

              {/* Import */}
              <div className="pt-3 border-t border-[#26384a] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-display font-bold uppercase tracking-wider text-[#39e58c]">
                    Import 64×64 Map JSON String
                  </span>
                  <label className="px-3 py-1.5 text-xs font-bold uppercase bg-[#1a2531] hover:bg-[#253545] border border-[#4c657d] text-[#dce7f2] cursor-pointer">
                    Load .json File
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    setImportStatus(null);
                  }}
                  placeholder='Paste exported 64×64 JSON string here ({"schema":"hse-map-64x64-v1", ...})'
                  className="w-full p-2.5 text-[11px] font-mono-num bg-[#0b1118] border border-[#32465a] focus:border-[#39e58c] text-[#eef5fb] resize-none outline-none"
                />
                {importStatus && (
                  <div
                    className={`p-2 text-xs border ${
                      importStatus.kind === 'ok'
                        ? 'bg-[#10261c] border-[#39e58c] text-[#b6ffd9]'
                        : 'bg-[#361518] border-[#ff4d4f] text-[#ffc2c4]'
                    }`}
                  >
                    {importStatus.text}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    onClick={handleRunImport}
                    disabled={!importText.trim()}
                    className={`px-4 py-2 text-xs font-display font-bold uppercase tracking-wider border-2 ${
                      importText.trim()
                        ? 'bg-[#f5a623] hover:bg-[#ffb842] border-[#ffe0a3] text-[#0d1218] cursor-pointer'
                        : 'bg-[#18212b] border-[#324252] text-[#6d8296] cursor-not-allowed'
                    }`}
                  >
                    Validate &amp; Import 64×64 Map
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
