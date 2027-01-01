import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Repeat2, Shield, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { POWER_UPS } from '../game/economy';
import type { HudSnapshot, PowerUpId } from '../game/types';
import { PowerUpIcon } from './WorldIcon';

interface GameHUDProps {
  hud: HudSnapshot;
  powerUpCounts: Record<PowerUpId, number>;
  soundEnabled: boolean;
  onPause: () => void;
  onToggleSound: () => void;
  onUsePowerUp: (id: PowerUpId) => void;
  onCycleGravity: () => void;
  onSwap: () => void;
}

export function GameHUD({
  hud,
  powerUpCounts,
  soundEnabled,
  onPause,
  onToggleSound,
  onUsePowerUp,
  onCycleGravity,
  onSwap,
}: GameHUDProps) {
  const evoLabels = ['Base', 'Charged', 'Nova', 'Celestial'];
  const GravityGlyph =
    hud.gravity === 'down' ? ArrowDown : hud.gravity === 'up' ? ArrowUp : hud.gravity === 'left' ? ArrowLeft : ArrowRight;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Top Unobtrusive HUD Bar */}
      <div className="pointer-events-auto w-full max-w-[1160px] mx-auto px-3 sm:px-5 pt-2.5 sm:pt-3.5">
        <div className="flex items-center justify-between gap-3 bg-[#080E1C]/82 backdrop-blur-md border border-white/10 rounded-xl px-3 sm:px-4 py-2 shadow-lg">
          {/* Left: Title & Objective */}
          <div className="min-w-0 flex items-center gap-3 sm:gap-5">
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm tracking-wide text-amber-200 truncate">
                {hud.levelTitle}
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-2 whitespace-nowrap">
                {hud.objectives.map((o, i) => (
                  <span key={o.kind + i} className="tabular-nums">
                    {o.label}: <span className={o.done ? 'text-emerald-300 font-semibold' : 'text-white font-semibold'}>{o.current}/{o.target}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Center: Score / Moves / Timer */}
          <div className="hidden sm:flex items-center gap-6 text-xs text-slate-300">
            <div className="text-center">
              <div className="text-[10px] text-slate-400">Score</div>
              <div className="font-mono text-sm font-semibold text-white tabular-nums">{hud.score.toLocaleString()}</div>
            </div>
            {hud.mode === 'time' ? (
              <div className="text-center">
                <div className="text-[10px] text-slate-400">Time</div>
                <div className={`font-mono text-sm font-semibold tabular-nums ${hud.timeLeftSec <= 15 ? 'text-rose-400' : 'text-amber-200'}`}>
                  {hud.timeLeftSec}s
                </div>
              </div>
            ) : hud.mode === 'endless' ? (
              <div className="text-center">
                <div className="text-[10px] text-slate-400">Wave</div>
                <div className="font-mono text-sm font-semibold text-emerald-300 tabular-nums">{hud.waveNumber}</div>
              </div>
            ) : (
              <div className="text-center">
                <div className="text-[10px] text-slate-400">Moves</div>
                <div className={`font-mono text-sm font-semibold tabular-nums ${hud.movesLeft <= 5 ? 'text-rose-400' : 'text-amber-200'}`}>
                  {hud.movesLeft}
                </div>
              </div>
            )}
            <div className="text-center">
              <div className="text-[10px] text-slate-400">Combo</div>
              <div className="font-mono text-sm font-semibold text-amber-300 tabular-nums">{hud.combo}×</div>
            </div>
          </div>

          {/* Right: Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {hud.allowGravityShift && (
              <button
                onClick={onCycleGravity}
                className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-amber-200 bg-white/6 hover:bg-white/12 border border-amber-300/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Shift Gravity (G)"
              >
                <GravityGlyph className="w-3.5 h-3.5" />
                <span className="hidden md:inline capitalize">{hud.gravity}</span>
              </button>
            )}
            <button
              onClick={onSwap}
              className="flex items-center justify-center p-2 text-slate-200 bg-white/6 hover:bg-white/12 rounded-lg transition-colors cursor-pointer"
              title="Swap Orb (Space)"
              aria-label="Swap Orb"
            >
              <Repeat2 className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleSound}
              className="flex items-center justify-center p-2 text-slate-200 bg-white/6 hover:bg-white/12 rounded-lg transition-colors cursor-pointer"
              title="Toggle Sound"
              aria-label="Toggle Sound"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
            <button
              onClick={onPause}
              className="flex items-center justify-center p-2 text-slate-100 bg-white/8 hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
              title="Pause"
              aria-label="Pause Game"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact mobile metrics row & living energy / boss bar */}
        <div className="mt-1.5 flex items-center justify-between gap-3 px-1">
          <div className="flex sm:hidden items-center gap-3 text-[11px] font-mono text-slate-200 tabular-nums">
            <span>{hud.score.toLocaleString()}</span>
            <span className="text-slate-500">·</span>
            <span className={hud.movesLeft <= 5 && hud.mode !== 'endless' ? 'text-rose-400' : 'text-amber-200'}>
              {hud.mode === 'time' ? `${hud.timeLeftSec}s` : hud.mode === 'endless' ? `W${hud.waveNumber}` : `${hud.movesLeft} left`}
            </span>
            {hud.combo > 1 && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-amber-300">{hud.combo}×</span>
              </>
            )}
          </div>

          {/* Living World Energy & Evolution strip */}
          <div className="hidden sm:flex items-center gap-4 text-[11px] text-slate-300">
            <div className="flex items-center gap-2">
              <span className="text-slate-400 whitespace-nowrap">World Energy</span>
              <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 via-amber-300 to-amber-200 transition-all duration-300"
                  style={{ width: `${Math.round(hud.worldEnergy * 100)}%` }}
                />
              </div>
              <span className="font-mono tabular-nums text-amber-200">{Math.round(hud.worldEnergy * 100)}%</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-400 whitespace-nowrap">Orb: {evoLabels[hud.evolutionTier]}</span>
              <div className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-300 transition-all duration-200"
                  style={{ width: `${Math.round((hud.evolutionTier === 3 ? 1 : hud.evolutionCharge) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active status flags (unboxed clean inline labels) */}
          <div className="flex items-center gap-3 text-[11px] font-medium ml-auto">
            {hud.freezeTimeLeftSec > 0 && (
              <span className="inline-flex items-center gap-1 text-cyan-200 tabular-nums">
                <Snowflake className="w-3.5 h-3.5" /> Freeze {hud.freezeTimeLeftSec}s
              </span>
            )}
            {hud.shieldActive && (
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Shield className="w-3.5 h-3.5" /> Shield
              </span>
            )}
            {hud.descentInterval > 0 && (
              <span className="text-slate-400 tabular-nums whitespace-nowrap">
                Drop in {hud.shotsUntilDescent}
              </span>
            )}
          </div>
        </div>

        {/* Boss bar if boss battle */}
        {hud.boss && hud.boss.hp > 0 && (
          <div className="mt-1.5 max-w-md mx-auto bg-[#080E1C]/86 border border-amber-300/25 rounded-lg px-3 py-1.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-display text-amber-200 truncate">{hud.boss.name}</span>
              <span className="font-mono text-slate-300 tabular-nums whitespace-nowrap">
                HP {hud.boss.hp}/{hud.boss.maxHp} · Shields {hud.boss.shieldsLeft}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-amber-200 transition-all duration-200"
                style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Transient gameplay hint */}
        {hud.hintText && (
          <div className="mt-2 flex justify-center">
            <div className="px-3.5 py-1.5 rounded-lg bg-[#080E1C]/85 border border-white/10 text-xs text-slate-200 animate-fade-in">
              {hud.hintText}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Power-Up Dock */}
      <div className="pointer-events-auto w-full flex justify-center px-2 pb-2 sm:pb-3">
        <div className="flex items-center gap-1 sm:gap-1.5 bg-[#080E1C]/86 backdrop-blur-md border border-white/10 rounded-xl p-1.5 overflow-x-auto max-w-full nebula-scroll shadow-xl">
          {POWER_UPS.map((pu) => {
            const count = powerUpCounts[pu.id] ?? 0;
            const isActive = hud.activePowerUp === pu.id;
            return (
              <button
                key={pu.id}
                onClick={() => onUsePowerUp(pu.id)}
                title={`${pu.name} (${pu.keyBind}): ${pu.description}`}
                className={`relative flex flex-col items-center justify-center min-w-[46px] sm:min-w-[58px] h-12 sm:h-[52px] rounded-lg border transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-amber-400/20 border-amber-300 text-amber-100 -translate-y-0.5'
                    : count > 0
                      ? 'bg-white/5 hover:bg-white/12 border-white/10 text-slate-100'
                      : 'bg-white/[0.02] border-white/5 text-slate-500'
                }`}
              >
                <PowerUpIcon id={pu.id} className="w-4 h-4" />
                <span className="text-[10px] leading-tight mt-0.5 whitespace-nowrap">{pu.shortName}</span>
                <span
                  className={`absolute top-0.5 right-1 text-[9px] font-mono tabular-nums font-semibold ${
                    count > 0 ? 'text-amber-300' : 'text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
