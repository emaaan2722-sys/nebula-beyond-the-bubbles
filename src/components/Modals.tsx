import { ArrowRight, Coins, Gem, Gift, Play, RotateCcw, Star, Tv } from 'lucide-react';
import { DAILY_REWARDS } from '../game/economy';
import type { LevelResult } from '../game/types';

export function PauseModal({
  levelTitle,
  onResume,
  onRestart,
  onQuit,
  onSettings,
}: {
  levelTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onSettings: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 bg-[#040711]/78 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-sm bg-[#0D1526] border border-white/12 rounded-2xl p-6 text-center shadow-2xl animate-scale-in">
        <h2 className="font-display text-2xl text-amber-200 tracking-wide">Paused</h2>
        <p className="text-sm text-slate-400 mt-1">{levelTitle}</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" /> Resume
          </button>
          <button
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/8 hover:bg-white/14 text-slate-100 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" /> Restart Level
          </button>
          <button
            onClick={onSettings}
            className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Settings
          </button>
          <button
            onClick={onQuit}
            className="w-full py-2.5 px-4 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Return to Menu
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResultModal({
  result,
  onNext,
  onRestart,
  onMenu,
  onBonusAd,
  adClaimed,
}: {
  result: LevelResult;
  onNext?: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onBonusAd: () => void;
  adClaimed: boolean;
}) {
  return (
    <div className="fixed inset-0 z-40 bg-[#040711]/82 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-[#0D1526] border border-amber-300/20 rounded-2xl p-6 sm:p-7 text-center shadow-2xl animate-scale-in">
        <h2 className={`font-display text-3xl tracking-wide ${result.victory ? 'text-amber-200' : 'text-slate-200'}`}>
          {result.victory ? 'Realm Restored' : 'Out of Energy'}
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          {result.level.title}
          {result.isNewBest && result.victory ? ' · New Best Score' : ''}
        </p>

        {/* Stars */}
        <div className="mt-5 flex items-center justify-center gap-3">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`w-10 h-10 transition-transform ${
                s <= result.stars
                  ? 'text-amber-300 fill-amber-300 scale-105'
                  : 'text-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Clean tabular summary */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/8 py-4">
          <div>
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono text-lg font-semibold text-white tabular-nums">{result.score.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Best Combo</div>
            <div className="font-mono text-lg font-semibold text-amber-200 tabular-nums">{result.maxCombo}×</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Orbs Cleared</div>
            <div className="font-mono text-lg font-semibold text-sky-200 tabular-nums">{result.bubblesPopped}</div>
          </div>
        </div>

        {/* Rewards earned */}
        <div className="mt-4 flex items-center justify-center gap-6 text-sm">
          <span className="inline-flex items-center gap-1.5 text-amber-200 font-mono tabular-nums">
            <Coins className="w-4 h-4" /> +{result.coinsEarned} Coins
          </span>
          {result.gemsEarned > 0 && (
            <span className="inline-flex items-center gap-1.5 text-cyan-200 font-mono tabular-nums">
              <Gem className="w-4 h-4" /> +{result.gemsEarned} Gems
            </span>
          )}
        </div>

        {/* Optional reward-based ad simulation (transparent & fair) */}
        {!adClaimed && (
          <button
            onClick={onBonusAd}
            className="mt-4 w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 transition-colors cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5 text-amber-300" /> Optional: Watch Reward Sponsor (+120 Coins & +2 Gems)
          </button>
        )}

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={onRestart}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/8 hover:bg-white/14 text-slate-100 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" /> {result.victory ? 'Replay' : 'Try Again'}
          </button>
          {result.victory && onNext ? (
            <button
              onClick={onNext}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Next Chapter <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onMenu}
              className="flex-1 py-2.5 px-4 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              World Map
            </button>
          )}
        </div>

        <button
          onClick={onMenu}
          className="mt-3 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
        >
          Back to Menu
        </button>
      </div>
    </div>
  );
}

export function DailyRewardModal({
  streak,
  canClaim,
  onClaim,
  onClose,
}: {
  streak: number;
  canClaim: boolean;
  onClaim: () => void;
  onClose: () => void;
}) {
  const activeDay = canClaim ? (streak % 7) + 1 : ((streak - 1) % 7) + 1;
  return (
    <div className="fixed inset-0 z-40 bg-[#040711]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-[#0D1526] border border-amber-300/20 rounded-2xl p-6 shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl text-amber-200">Daily Supply</h2>
            <p className="text-xs text-slate-400 mt-0.5">Return each day to grow your cosmic streak</p>
          </div>
          <Gift className="w-7 h-7 text-amber-300 shrink-0" />
        </div>

        <div className="mt-5 grid grid-cols-4 sm:grid-cols-7 gap-2">
          {DAILY_REWARDS.map((r) => {
            const isToday = r.day === activeDay;
            const claimed = !canClaim && r.day <= activeDay;
            return (
              <div
                key={r.day}
                className={`rounded-xl p-2.5 text-center border ${
                  isToday && canClaim
                    ? 'bg-amber-300/15 border-amber-300 text-amber-100'
                    : claimed
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                      : 'bg-white/[0.03] border-white/8 text-slate-400'
                }`}
              >
                <div className="text-[10px] font-medium">{r.label}</div>
                <div className="mt-1.5 font-mono text-xs tabular-nums text-amber-200">{r.coins}c</div>
                <div className="font-mono text-[10px] tabular-nums text-cyan-200">+{r.gems}g</div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            Close
          </button>
          {canClaim && (
            <button
              onClick={onClaim}
              className="px-5 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              Claim Reward
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function SponsorBonusModal({
  onComplete,
  onCancel,
}: {
  onComplete: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#040711]/90 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-sm bg-[#0D1526] border border-white/15 rounded-2xl p-6 text-center shadow-2xl">
        <Tv className="w-10 h-10 text-amber-300 mx-auto" />
        <h3 className="font-display text-xl text-white mt-3">Optional Sponsor Break</h3>
        <p className="text-sm text-slate-400 mt-1.5">
          In the Google Play build, this triggers an optional rewarded ad SDK placement. Never required to finish any level.
        </p>
        <div className="mt-5 flex gap-2.5">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl bg-white/6 hover:bg-white/12 text-slate-300 text-sm cursor-pointer"
          >
            Skip
          </button>
          <button
            onClick={onComplete}
            className="flex-1 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Collect Bonus
          </button>
        </div>
      </div>
    </div>
  );
}
