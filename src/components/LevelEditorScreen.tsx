import React from 'react';
import { DIRS, Role, TileType, UpperTileType } from '../game/types';
import { EDITOR_TOOL_GROUPS, UPPER_EDITOR_TOOLS } from './uiData';

interface LevelEditorScreenProps {
  editorFloor: 0 | 1;
  editorBrush: TileType;
  editorUpperBrush: UpperTileType;
  editorBeltDir: number;
  editorValid: boolean;
  editorPaletteOpen: boolean;
  saveBanner: string;
  hoverCoord: string;
  role: Role;
  previewUrls: Record<number, string>;
  upperPreviewUrls: Record<number, string>;
  onTogglePalette: () => void;
  onSelectFloor: (floor: 0 | 1) => void;
  onSelectBrush: (tile: TileType) => void;
  onSelectUpperBrush: (ut: UpperTileType) => void;
  onLoadTemplate: (tpl: 'blank' | 'chem' | 'ammonia' | 'petrochem' | 'food' | 'noodle' | 'dairy') => void;
  onRotateBeltDir: () => void;
  onToggleRole: () => void;
  onSave: () => void;
  onTestPlay: () => void;
  onBackToSetup: () => void;
  onZoom: (delta: number) => void;
  onRotate: (steps: number) => void;
  onPan: (right: number, up: number) => void;
}

export const LevelEditorScreen: React.FC<LevelEditorScreenProps> = ({
  editorFloor,
  editorBrush,
  editorUpperBrush,
  editorBeltDir,
  editorValid,
  editorPaletteOpen,
  saveBanner,
  hoverCoord,
  role,
  previewUrls,
  upperPreviewUrls,
  onTogglePalette,
  onSelectFloor,
  onSelectBrush,
  onSelectUpperBrush,
  onLoadTemplate,
  onRotateBeltDir,
  onToggleRole,
  onSave,
  onTestPlay,
  onBackToSetup,
  onZoom,
  onRotate,
  onPan,
}) => {
  return (
    <>
      {/* Top Editor Bar */}
      <header className="fixed top-0 left-0 right-0 z-20 bg-[#111922]/96 border-b-2 border-[#36495c] px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5">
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
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold bg-[#1a2530] hover:bg-[#253545] border-2 border-[#36495c] text-[#dde7f0] cursor-pointer"
          >
            <option value="" disabled>
              Load Template…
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
            onClick={onToggleRole}
            className="px-2.5 py-1.5 min-h-[38px] text-xs font-bold bg-[#1a2530] hover:bg-[#253545] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
          >
            Role: {role === 'hider' ? 'Hider 5v1' : 'Seeker 1v5'}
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

      {/* Left Collapsible 2-Floor Brush Palette */}
      {editorPaletteOpen && (
        <aside className="fixed top-16 left-2.5 bottom-12 z-20 w-56 bg-[#111922]/95 border-2 border-[#36495c] p-2 overflow-y-auto space-y-2.5">
          {editorFloor === 1 ? (
            <div className="space-y-1">
              <div className="px-1 pt-0.5 text-[10px] font-display font-bold uppercase tracking-widest text-[#5ce1e6] border-b border-[#2b3c4d] pb-0.5">
                Floor 1 Elevated Catwalks
              </div>
              {UPPER_EDITOR_TOOLS.map((tool) => (
                <button
                  key={tool.tile}
                  onClick={() => onSelectUpperBrush(tool.tile)}
                  className={`w-full p-1.5 min-h-[42px] border-2 flex items-center gap-2 text-left cursor-pointer ${
                    editorUpperBrush === tool.tile
                      ? 'bg-[#1a333d] border-[#5ce1e6] text-white'
                      : 'bg-[#10171f] hover:bg-[#192430] border-[#283847] text-[#a9bdd0]'
                  }`}
                >
                  {upperPreviewUrls[tool.tile] ? (
                    <img
                      src={upperPreviewUrls[tool.tile]}
                      alt={tool.label}
                      className="w-7 h-7 border border-[#536e88] shrink-0"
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
            EDITOR_TOOL_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-1 pt-0.5 text-[10px] font-display font-bold uppercase tracking-widest text-[#f5a623] border-b border-[#2b3c4d] pb-0.5">
                  {group.title}
                </div>
                {group.items.map((tool) => (
                  <button
                    key={tool.tile}
                    onClick={() => onSelectBrush(tool.tile)}
                    className={`w-full p-1.5 min-h-[40px] border-2 flex items-center gap-2 text-left cursor-pointer ${
                      editorBrush === tool.tile
                        ? 'bg-[#223445] border-[#f5a623] text-white'
                        : 'bg-[#10171f] hover:bg-[#192430] border-[#283847] text-[#a9bdd0]'
                    }`}
                  >
                    {previewUrls[tool.tile] ? (
                      <img
                        src={previewUrls[tool.tile]}
                        alt={tool.label}
                        className="w-7 h-7 border border-[#536e88] shrink-0"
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
            ))
          )}
        </aside>
      )}

      {/* Bottom-Right Editor Camera Pan / Zoom / Orbit Pad */}
      <div className="fixed bottom-12 right-3 z-20 flex flex-col items-end gap-1.5">
        <div className="flex gap-1">
          <button
            onClick={() => onZoom(-0.2)}
            className="w-10 h-10 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Zoom In (+)"
          >
            +
          </button>
          <button
            onClick={() => onZoom(0.2)}
            className="w-10 h-10 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Zoom Out (-)"
          >
            −
          </button>
          <button
            onClick={() => onRotate(-1)}
            className="w-10 h-10 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Rotate CCW (Q)"
          >
            ↺
          </button>
          <button
            onClick={() => onRotate(1)}
            className="w-10 h-10 bg-[#141d26]/95 border-2 border-[#536e88] text-sm font-black text-[#eef4fa] cursor-pointer"
            title="Rotate CW (E)"
          >
            ↻
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1 bg-[#121a23]/92 border-2 border-[#36495c] p-1">
          <div />
          <button
            onClick={() => onPan(0, 1)}
            className="w-9 h-9 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ▲
          </button>
          <div />
          <button
            onClick={() => onPan(-1, 0)}
            className="w-9 h-9 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ◀
          </button>
          <div className="w-9 h-9 flex items-center justify-center text-[9px] text-[#8fa4b8] font-bold">
            PAN
          </div>
          <button
            onClick={() => onPan(1, 0)}
            className="w-9 h-9 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ▶
          </button>
          <div />
          <button
            onClick={() => onPan(0, -1)}
            className="w-9 h-9 bg-[#1c2836] border border-[#536e88] text-xs font-black cursor-pointer"
          >
            ▼
          </button>
          <div />
        </div>
      </div>

      {/* Bottom Validation & Coord Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-20 bg-[#111922]/95 border-t-2 border-[#36495c] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
        <div className="text-[#9bb0c4] truncate">
          64×64 2-Floor Editor · Paint: Tap/Drag · Right-Click: Erase · [L] Switch F0/F1 · [T] Dir · Pan: WASD/Pad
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
    </>
  );
};
