import React from 'react';
import { ReportData } from '../game/types';

interface PauseModalProps {
  returnToEditor: boolean;
  onResume: () => void;
  onOpenTutorial: () => void;
  onRestart: () => void;
  onReturnToEditor: () => void;
  onExitToSetup: () => void;
  onExitToWelcome: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  returnToEditor,
  onResume,
  onOpenTutorial,
  onRestart,
  onReturnToEditor,
  onExitToSetup,
  onExitToWelcome,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1117]/76 p-4">
      <div className="w-full max-w-sm bg-[#111922] border-2 border-[#536e88] p-5 text-center shadow-2xl">
        <div className="text-[11px] font-bold uppercase tracking-widest text-[#f5a623]">
          SHIFT SUSPENDED
        </div>
        <h2 className="font-display text-2xl font-bold text-[#eef4fa] mt-1 mb-4">
          CONTROL PAUSED
        </h2>
        <div className="space-y-2">
          <button
            onClick={onResume}
            className="mc-btn mc-btn-primary w-full py-3 text-xs font-display font-bold tracking-widest"
          >
            Resume Shift [Esc]
          </button>
          <button
            onClick={onOpenTutorial}
            className="w-full py-3 min-h-[46px] text-xs font-display font-bold uppercase tracking-wider bg-[#152b36] hover:bg-[#1e3c4c] border-2 border-[#5ce1e6] text-[#c7fbff] cursor-pointer"
          >
            Controls Guide
          </button>
          <button
            onClick={onRestart}
            className="w-full py-3 min-h-[46px] text-xs font-bold uppercase tracking-wider bg-[#1d2b38] hover:bg-[#27394a] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
          >
            Restart Shift
          </button>
          {returnToEditor && (
            <button
              onClick={onReturnToEditor}
              className="w-full py-3 min-h-[46px] text-xs font-bold uppercase tracking-wider bg-[#162a33] hover:bg-[#1e3a46] border-2 border-[#5ce1e6] text-[#c4fbff] cursor-pointer"
            >
              Return to Level Editor
            </button>
          )}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={onExitToSetup}
              className="py-2.5 text-xs font-bold uppercase tracking-wider bg-[#1a222b] hover:bg-[#24303d] border-2 border-[#36495c] text-[#9bb0c4] cursor-pointer"
            >
              Shift Setup
            </button>
            <button
              onClick={onExitToWelcome}
              className="py-2.5 text-xs font-bold uppercase tracking-wider bg-[#1a222b] hover:bg-[#24303d] border-2 border-[#36495c] text-[#9bb0c4] cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ReportModalProps {
  report: ReportData;
  onOpenLocker: () => void;
  onBackToSetup: () => void;
  onBackToEditor: () => void;
  onPlayAgain: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  report,
  onOpenLocker,
  onBackToSetup,
  onBackToEditor,
  onPlayAgain,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-[#0b1117]/80 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#111922] border-2 border-[#536e88] p-4 sm:p-6 my-auto shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#36495c] pb-3 mb-4">
          <div>
            <div
              className={`text-xs font-display font-bold uppercase tracking-[0.2em] ${
                report.playerWon ? 'text-[#39e58c]' : 'text-[#ff4d4f]'
              }`}
            >
              END-OF-SHIFT TELEMETRY REPORT
            </div>
            <h2 className="font-display text-xl sm:text-3xl font-bold text-[#eef4fa] mt-0.5">
              {report.playerWon
                ? report.role === 'hider'
                  ? 'SQUAD SURVIVED — SHIFT CLEAR'
                  : report.stats.eliminations >= 5
                    ? 'ALL 5 HIDERS ELIMINATED'
                    : 'FACILITY SWEPT — 100% ALERT'
                : report.role === 'hider'
                  ? report.stats.eliminations >= 5
                    ? 'SQUAD ELIMINATED — SHIFT LOST'
                    : 'COMPROMISED — ALERT 100%'
                  : 'SHIFT EXPIRED — HIDERS ESCAPED'}
            </h2>
            <div className="text-xs text-[#9bb0c4] mt-1">
              {report.mapName} · {report.role === 'hider' ? 'Hider Squad 5v1' : 'Seeker 1v5'} ·{' '}
              {report.diffLabel}
            </div>
          </div>
          <div className="bg-[#0d1218] border-2 border-[#f5a623] px-3 py-1.5 text-right">
            <div className="text-[10px] text-[#8fa4b8]">TOTAL BALANCE</div>
            <div className="font-mono-num text-base font-black text-[#f5a623]">{report.totalAp} AP</div>
          </div>
        </div>

        {/* AP Award Box */}
        <div
          className={`p-3 border-2 mb-4 flex flex-wrap items-center justify-between gap-2 ${
            report.apEarned > 0
              ? 'bg-[#12261d] border-[#39e58c]'
              : 'bg-[#171e26] border-[#36495c]'
          }`}
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#eef4fa]">
              {report.apEarned > 0
                ? `SHIFT AWARD: +${report.apEarned} ACHIEVEMENT POINTS`
                : 'NO AP AWARDED — WIN A SHIFT TO EARN LOCKER POINTS'}
            </div>
            {report.apParts.length > 0 && (
              <div className="text-[11px] text-[#9effcb] mt-0.5">{report.apParts.join(' · ')}</div>
            )}
          </div>
          <button
            onClick={onOpenLocker}
            className="px-3 py-2 min-h-[42px] text-xs font-bold uppercase bg-[#1c2c38] hover:bg-[#283e4f] border-2 border-[#f5a623] text-[#ffd894] cursor-pointer"
          >
            Open Locker
          </button>
        </div>

        {/* 6-Card Session Telemetry Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
          <div className="bg-[#0f161e] border border-[#36495c] p-2.5">
            <div className="text-[10px] uppercase text-[#8fa4b8]">Peak Facility Alert</div>
            <div className="font-mono-num text-lg font-black text-[#eef4fa]">{report.peakMeter}%</div>
          </div>
          <div className="bg-[#0f161e] border border-[#36495c] p-2.5">
            <div className="text-[10px] uppercase text-[#8fa4b8]">Shift Elapsed</div>
            <div className="font-mono-num text-lg font-black text-[#eef4fa]">
              {report.stats.shiftElapsed.toFixed(1)}s
            </div>
          </div>
          <div className="bg-[#0f161e] border border-[#36495c] p-2.5">
            <div className="text-[10px] uppercase text-[#8fa4b8]">Eliminations</div>
            <div className="font-mono-num text-lg font-black text-[#ff4d4f]">
              {report.stats.eliminations} / 5
            </div>
          </div>
          <div className="bg-[#0f161e] border border-[#36495c] p-2.5">
            <div className="text-[10px] uppercase text-[#8fa4b8]">Thermal Pings</div>
            <div className="font-mono-num text-lg font-black text-[#5ce1e6]">
              {report.stats.thermalPings}
            </div>
          </div>
          <div className="bg-[#0f161e] border border-[#36495c] p-2.5">
            <div className="text-[10px] uppercase text-[#8fa4b8]">Valves Pulled</div>
            <div className="font-mono-num text-lg font-black text-[#39e58c]">
              {report.stats.valvesPulled}
            </div>
          </div>
          <div className="bg-[#0f161e] border border-[#36495c] p-2.5">
            <div className="text-[10px] uppercase text-[#8fa4b8]">
              {report.role === 'hider' ? 'Time Concealed' : 'Spotted Entries'}
            </div>
            <div className="font-mono-num text-lg font-black text-[#eef4fa]">
              {report.role === 'hider'
                ? `${report.stats.timeHidden.toFixed(1)}s`
                : report.stats.spottedEntries}
            </div>
          </div>
        </div>

        {/* Report Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2b3c4d]">
          <div className="flex items-center gap-2">
            <button
              onClick={onBackToSetup}
              className="px-3.5 py-2.5 min-h-[44px] text-xs font-bold uppercase bg-[#1a2530] hover:bg-[#253545] border-2 border-[#536e88] text-[#dde7f0] cursor-pointer"
            >
              Change Role &amp; Map
            </button>
            {report.fromEditor && (
              <button
                onClick={onBackToEditor}
                className="px-3.5 py-2.5 min-h-[44px] text-xs font-bold uppercase bg-[#162a33] hover:bg-[#1e3a46] border-2 border-[#5ce1e6] text-[#c4fbff] cursor-pointer"
              >
                Edit Custom Map
              </button>
            )}
          </div>
          <button
            onClick={onPlayAgain}
            className="mc-btn mc-btn-primary px-6 py-2.5 text-xs font-display font-bold tracking-widest"
          >
            Play Again [Enter]
          </button>
        </div>
      </div>
    </div>
  );
};
