import React, { useEffect, useState } from 'react';
import { SFX } from '../game/audio';
import {
  ACTIVE_PERKS,
  ActivePerkId,
  getActivePerkSpec,
  getPassivePerkSpec,
  OUTFITS,
  PALETTES,
  PASSIVE_PERKS,
  PassivePerkId,
  PerkId,
  PerkSpec,
  ProgressData,
  Role,
} from '../game/types';

export type LockerTab = 'perks' | 'outfits' | 'colors';

interface ConfirmPurchaseTarget {
  kind: 'outfit' | 'palette' | 'perk';
  id: string;
  name: string;
  desc: string;
  cost: number;
  slotLabel?: string;
  swatches?: [string, string, string];
}

interface LockerScreenProps {
  progress: ProgressData;
  lockerRole: Role;
  initialTab?: LockerTab;
  onToggleRole: () => void;
  onSpin: (deltaRad: number) => void;
  onPreviewChange: (outfitId: string | null, paletteId: string | null) => void;
  onEquipOutfit: (outfitId: string) => void;
  onEquipPalette: (paletteId: string) => void;
  onEquipActivePerk: (perkId: ActivePerkId) => void;
  onEquipPassivePerk: (perkId: PassivePerkId) => void;
  onPurchaseOutfit: (outfitId: string, cost: number) => void;
  onPurchasePalette: (paletteId: string, cost: number) => void;
  onPurchasePerk: (perkId: PerkId, cost: number) => void;
  onBackToSetup: () => void;
}

export const LockerScreen: React.FC<LockerScreenProps> = ({
  progress,
  lockerRole,
  initialTab = 'perks',
  onToggleRole,
  onSpin,
  onPreviewChange,
  onEquipOutfit,
  onEquipPalette,
  onEquipActivePerk,
  onEquipPassivePerk,
  onPurchaseOutfit,
  onPurchasePalette,
  onPurchasePerk,
  onBackToSetup,
}) => {
  const [tab, setTab] = useState<LockerTab>(initialTab);
  const [previewOutfitId, setPreviewOutfitId] = useState<string | null>(null);
  const [previewPaletteId, setPreviewPaletteId] = useState<string | null>(null);
  const [confirmItem, setConfirmItem] = useState<ConfirmPurchaseTarget | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Sync live 3D pedestal avatar with current try-on selection
  useEffect(() => {
    onPreviewChange(previewOutfitId, previewPaletteId);
  }, [previewOutfitId, previewPaletteId, onPreviewChange]);

  // Ensure avatar reverts to equipped gear if Locker unmounts
  useEffect(() => {
    return () => {
      onPreviewChange(null, null);
    };
  }, [onPreviewChange]);

  // Allow Escape to close the confirmation modal cleanly
  useEffect(() => {
    if (!confirmItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmItem(null);
        SFX.uiClick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmItem]);

  const lockedPreviewOutfit =
    previewOutfitId && !progress.unlockedOutfits.includes(previewOutfitId)
      ? OUTFITS.find((o) => o.id === previewOutfitId) ?? null
      : null;

  const lockedPreviewPalette =
    previewPaletteId && !progress.unlockedPalettes.includes(previewPaletteId)
      ? PALETTES.find((p) => p.id === previewPaletteId) ?? null
      : null;

  const hasPreview = Boolean(lockedPreviewOutfit || lockedPreviewPalette);

  const handleOutfitClick = (outfitId: string) => {
    SFX.unlock();
    const owned = progress.unlockedOutfits.includes(outfitId);
    if (owned) {
      setPreviewOutfitId(null);
      onEquipOutfit(outfitId);
    } else {
      setPreviewOutfitId(outfitId);
      SFX.uiClick();
    }
  };

  const handlePaletteClick = (paletteId: string) => {
    SFX.unlock();
    const owned = progress.unlockedPalettes.includes(paletteId);
    if (owned) {
      setPreviewPaletteId(null);
      onEquipPalette(paletteId);
    } else {
      setPreviewPaletteId(paletteId);
      SFX.uiClick();
    }
  };

  const handlePerkClick = (perk: PerkSpec) => {
    SFX.unlock();
    const owned = progress.unlockedPerks.includes(perk.id);
    if (owned) {
      if (perk.slot === 'active') onEquipActivePerk(perk.id as ActivePerkId);
      else onEquipPassivePerk(perk.id as PassivePerkId);
      return;
    }
    if (progress.ap < perk.cost) {
      SFX.uiClick();
      return;
    }
    SFX.uiClick();
    setConfirmItem({
      kind: 'perk',
      id: perk.id,
      name: perk.name,
      desc: perk.desc,
      cost: perk.cost,
      slotLabel: perk.slot === 'active' ? 'ACTIVE PERK [G]' : 'PASSIVE PERK',
    });
  };

  const handleResetPreview = () => {
    setPreviewOutfitId(null);
    setPreviewPaletteId(null);
    SFX.uiClick();
  };

  const openConfirmForOutfit = (outfitId: string) => {
    const item = OUTFITS.find((o) => o.id === outfitId);
    if (!item || progress.ap < item.cost) return;
    SFX.unlock();
    SFX.uiClick();
    setConfirmItem({
      kind: 'outfit',
      id: item.id,
      name: item.name,
      desc: item.desc,
      cost: item.cost,
    });
  };

  const openConfirmForPalette = (paletteId: string) => {
    const item = PALETTES.find((p) => p.id === paletteId);
    if (!item || progress.ap < item.cost) return;
    SFX.unlock();
    SFX.uiClick();
    setConfirmItem({
      kind: 'palette',
      id: item.id,
      name: item.name,
      desc: 'Applies across all Hider and Seeker voxel rigs.',
      cost: item.cost,
      swatches: [item.main, item.trim, item.visor],
    });
  };

  const handleConfirmPurchase = () => {
    if (!confirmItem) return;
    if (confirmItem.kind === 'outfit') {
      onPurchaseOutfit(confirmItem.id, confirmItem.cost);
      setPreviewOutfitId(null);
    } else if (confirmItem.kind === 'palette') {
      onPurchasePalette(confirmItem.id, confirmItem.cost);
      setPreviewPaletteId(null);
    } else {
      onPurchasePerk(confirmItem.id as PerkId, confirmItem.cost);
    }
    setConfirmItem(null);
  };

  const handleExitLocker = () => {
    setPreviewOutfitId(null);
    setPreviewPaletteId(null);
    onPreviewChange(null, null);
    onBackToSetup();
  };

  const activeEquippedSpec = getActivePerkSpec(progress.equippedActivePerk);
  const passiveEquippedSpec = getPassivePerkSpec(progress.equippedPassivePerk);

  return (
    <>
      {/* Live Pedestal Controls */}
      <div className="fixed top-4 left-4 md:top-auto md:bottom-5 md:left-5 z-20 flex flex-wrap items-center gap-2">
        <button
          onClick={onToggleRole}
          className="px-3 py-2 min-h-[44px] text-xs font-display font-bold uppercase tracking-wider bg-[#141d26]/95 hover:bg-[#1f2d3b] border-2 border-[#f5a623] text-[#ffd894] cursor-pointer"
        >
          Preview: {lockerRole === 'hider' ? 'Hider Rig' : 'Seeker Rig'}
        </button>
        <button
          onClick={() => onSpin(-0.55)}
          className="px-3 py-2 min-h-[44px] text-xs font-bold bg-[#141d26]/95 hover:bg-[#1f2d3b] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
        >
          ↺ Turn
        </button>
        <button
          onClick={() => onSpin(0.55)}
          className="px-3 py-2 min-h-[44px] text-xs font-bold bg-[#141d26]/95 hover:bg-[#1f2d3b] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
        >
          Turn ↻
        </button>
      </div>

      {/* Try-On Pedestal Indicator (when trying on locked gear) */}
      {hasPreview && (
        <div className="fixed top-16 left-4 md:top-5 md:left-5 z-20 bg-[#0d1620]/95 border-2 border-[#5ce1e6] px-3 py-2 max-w-xs">
          <div className="text-[10px] font-display font-bold uppercase tracking-widest text-[#5ce1e6]">
            LIVE TRY-ON PREVIEW
          </div>
          <div className="text-xs text-[#e6f1fb] mt-0.5 leading-snug">
            {[lockedPreviewOutfit?.name, lockedPreviewPalette?.name].filter(Boolean).join(' + ')}
          </div>
        </div>
      )}

      {/* Right Customization & Tactical Armory Drawer */}
      <aside className="fixed left-0 right-0 bottom-0 max-h-[62vh] md:max-h-none md:left-auto md:top-0 md:w-full md:max-w-md z-20 bg-[#111922]/96 border-t-2 md:border-t-0 md:border-l-2 border-[#536e88] flex flex-col">
        {/* Sticky Top Header */}
        <div className="border-b-2 border-[#36495c] px-4 sm:px-5 py-3 shrink-0 bg-[#0e151d] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-[#f5a623] font-bold">
                TACTICAL ARMORY &amp; GEAR LOCKER
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#eef4fa]">
                PERKS &amp; CUSTOMIZATION
              </h2>
            </div>
            <div className="bg-[#0c1117] border-2 border-[#f5a623] px-3 py-1 text-right shrink-0">
              <div className="text-[10px] text-[#8fa4b8]">SHIFT CREDITS</div>
              <div className="font-mono-num text-sm font-black text-[#f5a623]">{progress.ap} CR</div>
            </div>
          </div>

          {/* Equipped Active + Passive Loadout Summary Strip */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-[#0b131b] border border-[#2d4554] px-2.5 py-1.5">
              <div className="text-[9px] font-mono-num uppercase tracking-wider text-[#5ce1e6]">
                ACTIVE [G]
              </div>
              <div className="font-bold text-[#eef5fb] truncate">{activeEquippedSpec.name}</div>
            </div>
            <div className="bg-[#0b131b] border border-[#264638] px-2.5 py-1.5">
              <div className="text-[9px] font-mono-num uppercase tracking-wider text-[#39e58c]">
                PASSIVE
              </div>
              <div className="font-bold text-[#eef5fb] truncate">{passiveEquippedSpec.name}</div>
            </div>
          </div>

          {/* 3-Tab Switcher */}
          <div className="grid grid-cols-3 border border-[#32465a] bg-[#0a1017]">
            {(
              [
                { id: 'perks', label: `Perks (${progress.unlockedPerks.length}/${ACTIVE_PERKS.length + PASSIVE_PERKS.length})` },
                { id: 'outfits', label: `Outfits (${progress.unlockedOutfits.length})` },
                { id: 'colors', label: `Colors (${progress.unlockedPalettes.length})` },
              ] as Array<{ id: LockerTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  SFX.unlock();
                  SFX.uiClick();
                }}
                className={`py-2 px-2 text-[11px] font-display font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'border-[#f5a623] bg-[#162330] text-[#f4f8fc]'
                    : 'border-transparent text-[#869cb1] hover:text-[#d0dfec]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
          {tab === 'perks' && (
            <>
              {/* Active Perks [G] */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-[#5ce1e6]">
                    ACTIVE PERKS · PRESS [G] (EQUIP 1)
                  </span>
                  <span className="font-mono-num text-[10px] text-[#758ca1]">
                    STARTER FREE
                  </span>
                </div>
                <div className="space-y-2">
                  {ACTIVE_PERKS.map((perk) => {
                    const owned = progress.unlockedPerks.includes(perk.id);
                    const equipped = progress.equippedActivePerk === perk.id;
                    const affordable = progress.ap >= perk.cost;
                    return (
                      <button
                        key={perk.id}
                        onClick={() => handlePerkClick(perk)}
                        className={`w-full p-2.5 border-2 flex items-start justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                          equipped
                            ? 'bg-[#122a34] border-[#5ce1e6] text-white'
                            : owned
                              ? 'bg-[#17222d] hover:bg-[#202f3d] border-[#4b647c] text-[#dde7f0]'
                              : affordable
                                ? 'bg-[#1c1a14] hover:bg-[#292418] border-[#c98b24] text-[#ffe1a8]'
                                : 'bg-[#121820] border-[#2c3c4c] text-[#8fa4b8]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold leading-snug">{perk.name}</span>
                            {perk.cooldown ? (
                              <span className="font-mono-num text-[10px] text-[#8ea5ba]">
                                {perk.cooldown}s CD
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] opacity-85 leading-snug mt-0.5">
                            {perk.desc}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono-num text-[11px] font-black uppercase tracking-wider ${
                              equipped
                                ? 'text-[#5ce1e6]'
                                : owned
                                  ? 'text-[#b5c7d8]'
                                  : affordable
                                    ? 'text-[#f5a623]'
                                    : 'text-[#7c92a6]'
                            }`}
                          >
                            {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `${perk.cost} CR`}
                          </div>
                          {!owned && (
                            <div className="text-[9px] uppercase tracking-wider text-[#8fa4b8]">
                              {affordable ? 'Unlock' : `Need ${perk.cost - progress.ap}`}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Passive Perks */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-[#39e58c]">
                    PASSIVE PERKS · ALWAYS ACTIVE (EQUIP 1)
                  </span>
                  <span className="font-mono-num text-[10px] text-[#758ca1]">
                    PERMANENT UNLOCK
                  </span>
                </div>
                <div className="space-y-2">
                  {PASSIVE_PERKS.map((perk) => {
                    const owned = progress.unlockedPerks.includes(perk.id);
                    const equipped = progress.equippedPassivePerk === perk.id;
                    const affordable = progress.ap >= perk.cost;
                    return (
                      <button
                        key={perk.id}
                        onClick={() => handlePerkClick(perk)}
                        className={`w-full p-2.5 border-2 flex items-start justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                          equipped
                            ? 'bg-[#122a1e] border-[#39e58c] text-white'
                            : owned
                              ? 'bg-[#17222d] hover:bg-[#202f3d] border-[#4b647c] text-[#dde7f0]'
                              : affordable
                                ? 'bg-[#1c1a14] hover:bg-[#292418] border-[#c98b24] text-[#ffe1a8]'
                                : 'bg-[#121820] border-[#2c3c4c] text-[#8fa4b8]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-snug">{perk.name}</div>
                          <div className="text-[11px] opacity-85 leading-snug mt-0.5">
                            {perk.desc}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono-num text-[11px] font-black uppercase tracking-wider ${
                              equipped
                                ? 'text-[#39e58c]'
                                : owned
                                  ? 'text-[#b5c7d8]'
                                  : affordable
                                    ? 'text-[#f5a623]'
                                    : 'text-[#7c92a6]'
                            }`}
                          >
                            {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `${perk.cost} CR`}
                          </div>
                          {!owned && (
                            <div className="text-[9px] uppercase tracking-wider text-[#8fa4b8]">
                              {affordable ? 'Unlock' : `Need ${perk.cost - progress.ap}`}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'outfits' && (
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-[#8fa4b8]">
                  VOXEL OUTFITS ({OUTFITS.length})
                </span>
                <span className="font-mono-num text-[10px] text-[#758ca1]">
                  CLICK LOCKED TO TRY ON LIVE
                </span>
              </div>
              <div className="space-y-2">
                {OUTFITS.map((o) => {
                  const owned = progress.unlockedOutfits.includes(o.id);
                  const equipped = progress.equippedOutfit === o.id;
                  const previewing = !owned && previewOutfitId === o.id;
                  const affordable = progress.ap >= o.cost;
                  return (
                    <button
                      key={o.id}
                      onClick={() => handleOutfitClick(o.id)}
                      className={`w-full p-2.5 min-h-[48px] border-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                        previewing
                          ? 'bg-[#122b36] border-[#5ce1e6] text-white'
                          : equipped && !previewOutfitId
                            ? 'bg-[#162e23] border-[#39e58c] text-white'
                            : owned
                              ? 'bg-[#17222d] hover:bg-[#202f3d] border-[#4b647c] text-[#dde7f0]'
                              : affordable
                                ? 'bg-[#1c1a14] hover:bg-[#292418] border-[#c98b24] text-[#ffe1a8]'
                                : 'bg-[#121820] hover:bg-[#1a222c] border-[#334454] text-[#9eb2c4]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug">{o.name}</div>
                        <div className="text-[11px] opacity-80 leading-snug">{o.desc}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono-num text-[11px] font-black uppercase tracking-wider ${
                            previewing
                              ? 'text-[#5ce1e6]'
                              : equipped
                                ? 'text-[#39e58c]'
                                : owned
                                  ? 'text-[#b5c7d8]'
                                  : affordable
                                    ? 'text-[#f5a623]'
                                    : 'text-[#8ea4b8]'
                          }`}
                        >
                          {previewing ? 'PREVIEWING' : equipped ? 'EQUIPPED' : owned ? 'OWNED' : `${o.cost} CR`}
                        </div>
                        {!owned && (
                          <div className="text-[9px] uppercase tracking-wider text-[#8fa4b8]">
                            {previewing ? `${o.cost} CR` : 'Try On'}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'colors' && (
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-[#8fa4b8]">
                  SUIT COLOR SKINS ({PALETTES.length})
                </span>
                <span className="font-mono-num text-[10px] text-[#758ca1]">
                  {progress.unlockedPalettes.length}/{PALETTES.length} OWNED
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PALETTES.map((p) => {
                  const owned = progress.unlockedPalettes.includes(p.id);
                  const equipped = progress.equippedPalette === p.id;
                  const previewing = !owned && previewPaletteId === p.id;
                  const affordable = progress.ap >= p.cost;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handlePaletteClick(p.id)}
                      className={`p-2.5 min-h-[64px] border-2 text-left cursor-pointer transition-colors ${
                        previewing
                          ? 'bg-[#122b36] border-[#5ce1e6] text-white'
                          : equipped && !previewPaletteId
                            ? 'bg-[#162e23] border-[#39e58c] text-white'
                            : owned
                              ? 'bg-[#17222d] hover:bg-[#202f3d] border-[#4b647c] text-[#dde7f0]'
                              : affordable
                                ? 'bg-[#1c1a14] hover:bg-[#292418] border-[#c98b24] text-[#ffe1a8]'
                                : 'bg-[#121820] hover:bg-[#1a222c] border-[#334454] text-[#9eb2c4]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <div className="flex items-center gap-1">
                          <span className="w-4 h-4 border border-black/50" style={{ background: p.main }} />
                          <span className="w-4 h-4 border border-black/50" style={{ background: p.trim }} />
                          <span className="w-4 h-4 border border-black/50" style={{ background: p.visor }} />
                        </div>
                        {!owned && (
                          <span className="text-[9px] uppercase tracking-wider text-[#8fa4b8]">
                            {previewing ? `${p.cost} CR` : 'Try'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold leading-tight truncate">{p.name}</div>
                      <div
                        className={`font-mono-num text-[10px] font-bold uppercase mt-0.5 ${
                          previewing
                            ? 'text-[#5ce1e6]'
                            : equipped
                              ? 'text-[#39e58c]'
                              : owned
                                ? 'text-[#b5c7d8]'
                                : affordable
                                  ? 'text-[#f5a623]'
                                  : 'text-[#8ea4b8]'
                        }`}
                      >
                        {previewing ? 'PREVIEWING' : equipped ? 'EQUIPPED' : owned ? 'OWNED' : `${p.cost} CR`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer: Preview Purchase Actions + Back */}
        <div className="px-4 sm:px-5 py-3.5 border-t-2 border-[#36495c] bg-[#0e151d] space-y-2.5 shrink-0">
          {hasPreview && (
            <div className="bg-[#111e29] border border-[#5ce1e6] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-display font-bold uppercase tracking-widest text-[#5ce1e6]">
                  TRYING ON LOCKED GEAR
                </span>
                <button
                  onClick={handleResetPreview}
                  className="text-[10px] font-bold uppercase tracking-wider text-[#9bb0c4] hover:text-white underline cursor-pointer"
                >
                  Reset Preview
                </button>
              </div>

              {lockedPreviewOutfit && (
                <button
                  onClick={() => openConfirmForOutfit(lockedPreviewOutfit.id)}
                  disabled={progress.ap < lockedPreviewOutfit.cost}
                  className={`w-full py-2 px-3 text-xs font-display font-bold uppercase tracking-wider border-2 flex items-center justify-between gap-2 ${
                    progress.ap >= lockedPreviewOutfit.cost
                      ? 'bg-[#f5a623] hover:bg-[#ffb842] border-[#ffe0a3] text-[#0d1218] cursor-pointer'
                      : 'bg-[#1a222b] border-[#38495a] text-[#7c92a6] cursor-not-allowed'
                  }`}
                >
                  <span className="truncate">Buy {lockedPreviewOutfit.name}</span>
                  <span className="font-mono-num shrink-0">
                    {progress.ap >= lockedPreviewOutfit.cost
                      ? `${lockedPreviewOutfit.cost} CR`
                      : `Need ${lockedPreviewOutfit.cost - progress.ap} CR`}
                  </span>
                </button>
              )}

              {lockedPreviewPalette && (
                <button
                  onClick={() => openConfirmForPalette(lockedPreviewPalette.id)}
                  disabled={progress.ap < lockedPreviewPalette.cost}
                  className={`w-full py-2 px-3 text-xs font-display font-bold uppercase tracking-wider border-2 flex items-center justify-between gap-2 ${
                    progress.ap >= lockedPreviewPalette.cost
                      ? 'bg-[#f5a623] hover:bg-[#ffb842] border-[#ffe0a3] text-[#0d1218] cursor-pointer'
                      : 'bg-[#1a222b] border-[#38495a] text-[#7c92a6] cursor-not-allowed'
                  }`}
                >
                  <span className="truncate">Buy {lockedPreviewPalette.name}</span>
                  <span className="font-mono-num shrink-0">
                    {progress.ap >= lockedPreviewPalette.cost
                      ? `${lockedPreviewPalette.cost} CR`
                      : `Need ${lockedPreviewPalette.cost - progress.ap} CR`}
                  </span>
                </button>
              )}
            </div>
          )}

          <button
            onClick={handleExitLocker}
            className="w-full py-2.5 min-h-[44px] text-xs font-display font-bold uppercase tracking-widest bg-[#233140] hover:bg-[#2f4256] border-2 border-[#536e88] text-[#eef4fa] cursor-pointer"
          >
            Back to Shift Setup
          </button>
        </div>
      </aside>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#080d12]/80">
          <div className="w-full max-w-md bg-[#111a24] border-2 border-[#f5a623] shadow-2xl">
            <div className="px-5 py-3.5 border-b border-[#2c3e50] bg-[#0d141c] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f5a623]">
                  CONFIRM{' '}
                  {confirmItem.kind === 'perk'
                    ? confirmItem.slotLabel || 'PERK'
                    : confirmItem.kind === 'outfit'
                      ? 'OUTFIT'
                      : 'COLOR SKIN'}{' '}
                  UNLOCK
                </div>
                <h3 className="font-display text-lg font-bold text-[#f2f7fc] leading-tight mt-0.5">
                  {confirmItem.name}
                </h3>
              </div>
              {confirmItem.swatches && (
                <div className="flex items-center gap-1 shrink-0">
                  {confirmItem.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-5 h-5 border border-black/60"
                      style={{ background: hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#b7cadb] leading-relaxed">{confirmItem.desc}</p>

              <div className="bg-[#0b1118] border border-[#2a3b4d] p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#9ab0c4]">
                  <span>Current Credits</span>
                  <span className="font-mono-num font-bold text-[#e5eff8]">{progress.ap} CR</span>
                </div>
                <div className="flex items-center justify-between text-[#9ab0c4]">
                  <span>Unlock Cost</span>
                  <span className="font-mono-num font-bold text-[#f5a623]">−{confirmItem.cost} CR</span>
                </div>
                <div className="pt-2 border-t border-[#243445] flex items-center justify-between font-bold">
                  <span className="text-[#dce7f2]">Remaining Credits</span>
                  <span className="font-mono-num text-[#39e58c]">
                    {progress.ap - confirmItem.cost} CR
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => {
                    setConfirmItem(null);
                    SFX.uiClick();
                  }}
                  className="py-2.5 text-xs font-display font-bold uppercase tracking-wider bg-[#1c2836] hover:bg-[#263648] border-2 border-[#4d6780] text-[#dce7f2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmPurchase}
                  className="mc-btn mc-btn-primary py-2.5 text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
                >
                  Unlock &amp; Equip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
