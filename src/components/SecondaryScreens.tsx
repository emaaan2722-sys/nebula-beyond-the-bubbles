import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Gem,
  Lock,
  Play,
  RotateCcw,
  Star,
  Swords,
  Trophy,
} from 'lucide-react';
import { ACHIEVEMENTS, SHOP_ITEMS } from '../game/economy';
import { getWorldLevels } from '../game/levels';
import type { GameSettings, LevelConfig, SaveData, WorldId } from '../game/types';
import { EXPLORER_AVATAR_URL, WORLD_MAP, WORLDS } from '../game/worlds';

function ScreenHeader({
  title,
  subtitle,
  onBack,
  coins,
  gems,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  coins: number;
  gems: number;
}) {
  return (
    <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-5 pb-4 flex items-center justify-between gap-4 border-b border-white/10">
      <div className="flex items-center gap-4 min-w-0">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/6 hover:bg-white/12 text-slate-200 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl text-amber-100 tracking-wide truncate">{title}</h1>
          <p className="text-xs sm:text-sm text-slate-400 truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm font-mono tabular-nums shrink-0">
        <span className="inline-flex items-center gap-1.5 text-amber-200">
          <Coins className="w-4 h-4" /> {coins.toLocaleString()}
        </span>
        <span className="inline-flex items-center gap-1.5 text-cyan-200">
          <Gem className="w-4 h-4" /> {gems.toLocaleString()}
        </span>
      </div>
    </header>
  );
}

// ==========================================================
// WORLD SELECTION SCREEN
// ==========================================================
export function WorldsScreen({
  save,
  onSelectWorld,
  onBack,
}: {
  save: SaveData;
  onSelectWorld: (worldId: WorldId) => void;
  onBack: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#060A14]">
      <ScreenHeader
        title="Five Cosmic Worlds"
        subtitle="Choose a living realm to restore its lost energy"
        onBack={onBack}
        coins={save.coins}
        gems={save.gems}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-7 overflow-y-auto nebula-scroll">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WORLDS.map((w) => {
            const levels = getWorldLevels(w.id);
            const worldStars = levels.reduce((sum, l) => sum + (save.levelStars[l.id] || 0), 0);
            const maxStars = levels.length * 3;
            const unlocked = save.stats.totalStars >= w.unlockStars;

            return (
              <button
                key={w.id}
                onClick={() => unlocked && onSelectWorld(w.id)}
                className="group relative text-left rounded-2xl overflow-hidden bg-[#0D1526] border border-white/10 hover:border-amber-300/45 transition-all cursor-pointer flex flex-col"
              >
                <div className="relative h-44 overflow-hidden bg-slate-900">
                  <img
                    src={w.backgroundUrl}
                    alt={w.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D1526] via-[#0D1526]/35 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-300">World {w.index + 1} · {levels.length} Chapters</div>
                      <h2 className="font-display text-xl text-white">{w.name}</h2>
                    </div>
                    <div className="inline-flex items-center gap-1 text-xs font-mono text-amber-200 tabular-nums shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                      {worldStars}/{maxStars}
                    </div>
                  </div>
                  {!unlocked && (
                    <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center">
                      <span className="inline-flex items-center gap-1.5 text-sm text-slate-200">
                        <Lock className="w-4 h-4" /> Requires {w.unlockStars} Stars
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-300 leading-relaxed">{w.lore}</p>
                  </div>
                  <div className="pt-3 border-t border-white/8 flex items-center justify-between text-xs">
                    <span className="text-slate-400 truncate">{w.signatureMechanic}</span>
                    <span className="text-amber-200 font-medium whitespace-nowrap shrink-0 ml-2">Explore</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}

// ==========================================================
// LEVEL SELECTION MAP
// ==========================================================
export function LevelsScreen({
  worldId,
  save,
  onSelectLevel,
  onBack,
}: {
  worldId: WorldId;
  save: SaveData;
  onSelectLevel: (level: LevelConfig) => void;
  onBack: () => void;
}) {
  const world = WORLD_MAP[worldId];
  const levels = getWorldLevels(worldId);

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060A14]">
      <div className="fixed inset-0 z-0 opacity-28 pointer-events-none">
        <img src={world.backgroundUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060A14]/70 via-[#060A14]/60 to-[#060A14]" />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        <ScreenHeader
          title={world.name}
          subtitle={`${world.subtitle} · Boss: ${world.boss.name}`}
          onBack={onBack}
          coins={save.coins}
          gems={save.gems}
        />

        <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 overflow-y-auto nebula-scroll">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {levels.map((lvl, idx) => {
              const stars = save.levelStars[lvl.id] || 0;
              const best = save.levelBestScore[lvl.id] || 0;
              return (
                <button
                  key={lvl.id}
                  onClick={() => onSelectLevel(lvl)}
                  className={`group text-left rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between min-h-[172px] ${
                    lvl.isBossLevel
                      ? 'bg-[#141428]/90 border-amber-300/40 hover:border-amber-300'
                      : 'bg-[#0D1526]/88 border-white/10 hover:border-amber-300/45'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-mono tabular-nums">Chapter {idx + 1}</span>
                      {lvl.isBossLevel ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                          <Swords className="w-3.5 h-3.5" /> Boss
                        </span>
                      ) : (
                        <span>{lvl.objectives[0]?.label}</span>
                      )}
                    </div>
                    <h3 className="font-display text-lg text-white mt-2 group-hover:text-amber-200 transition-colors">
                      {lvl.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">{lvl.subtitle}</p>
                    <div className="mt-2 text-[11px] text-slate-400">
                      {lvl.moves} moves
                      {lvl.portals.length > 0 ? ' · Portals' : ''}
                      {lvl.allowGravityShift ? ' · Gravity Shift' : ''}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${s <= stars ? 'text-amber-300 fill-amber-300' : 'text-slate-700'}`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-300 tabular-nums">
                      {best > 0 && <span>{best.toLocaleString()}</span>}
                      <Play className="w-3.5 h-3.5 text-amber-300" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}

// ==========================================================
// SHOP SCREEN
// ==========================================================
export function ShopScreen({
  save,
  onPurchase,
  onEquip,
  onBack,
}: {
  save: SaveData;
  onPurchase: (itemId: string, currency: 'coins' | 'gems') => void;
  onEquip: (itemId: string, category: 'skin' | 'trail' | 'background') => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<'powerup' | 'skin' | 'trail' | 'background'>('powerup');
  const items = SHOP_ITEMS.filter((i) => i.category === tab);

  return (
    <div className="min-h-screen flex flex-col bg-[#060A14]">
      <ScreenHeader
        title="Cosmic Observatory Shop"
        subtitle="Unlock orb skins, trails, living backdrops, and optional boosters"
        onBack={onBack}
        coins={save.coins}
        gems={save.gems}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 overflow-y-auto nebula-scroll">
        {/* Segmented filter tabs */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10 mb-6">
          {(
            [
              ['powerup', 'Power-Ups'],
              ['skin', 'Orb Skins'],
              ['trail', 'Trails'],
              ['background', 'Backgrounds'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const owned =
              item.category === 'skin'
                ? save.ownedSkins.includes(item.id)
                : item.category === 'trail'
                  ? save.ownedTrails.includes(item.id)
                  : item.category === 'background'
                    ? save.ownedBackgrounds.includes(item.id)
                    : false;
            const equipped =
              (item.category === 'skin' && save.equippedSkin === item.id) ||
              (item.category === 'trail' && save.equippedTrail === item.id) ||
              (item.category === 'background' &&
                save.equippedBackground === (item.worldId || 'world'));

            const ownedQty = item.powerUpId ? save.powerUps[item.powerUpId] || 0 : 0;

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#0D1526] border border-white/10 p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 rounded-full shrink-0 border border-white/25"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, #ffffff, ${item.previewColor} 45%, ${item.previewSecondary || '#0D1526'} 100%)`,
                    }}
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-base text-white">{item.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.description}</p>
                    {item.category === 'powerup' && (
                      <div className="text-xs font-mono text-amber-200 mt-2 tabular-nums">Owned: {ownedQty}</div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center gap-2">
                  {owned ? (
                    <button
                      onClick={() =>
                        item.category !== 'powerup' && onEquip(item.id, item.category)
                      }
                      className={`w-full py-2 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/18 text-emerald-200 border border-emerald-400/30'
                          : 'bg-white/10 hover:bg-white/18 text-white'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </>
                      ) : (
                        'Equip'
                      )}
                    </button>
                  ) : (
                    <>
                      {item.priceCoins !== undefined && (
                        <button
                          disabled={save.coins < item.priceCoins}
                          onClick={() => onPurchase(item.id, 'coins')}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors font-mono tabular-nums cursor-pointer ${
                            save.coins >= item.priceCoins
                              ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" /> {item.priceCoins}
                        </button>
                      )}
                      {item.priceGems !== undefined && (
                        <button
                          disabled={save.gems < item.priceGems}
                          onClick={() => onPurchase(item.id, 'gems')}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors font-mono tabular-nums cursor-pointer ${
                            save.gems >= item.priceGems
                              ? 'bg-cyan-300 hover:bg-cyan-200 text-slate-950'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Gem className="w-3.5 h-3.5" /> {item.priceGems}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

// ==========================================================
// ACHIEVEMENTS SCREEN
// ==========================================================
export function AchievementsScreen({
  save,
  onClaim,
  onBack,
}: {
  save: SaveData;
  onClaim: (id: string) => void;
  onBack: () => void;
}) {
  const getMetricValue = (metric: (typeof ACHIEVEMENTS)[number]['metric']): number => {
    switch (metric) {
      case 'levels_cleared': return save.stats.levelsCleared;
      case 'total_stars': return save.stats.totalStars;
      case 'max_combo': return save.stats.maxCombo;
      case 'bosses_defeated': return save.stats.bossesDefeated;
      case 'creatures_rescued': return save.stats.creaturesRescued;
      case 'crystals_activated': return save.stats.crystalsActivated;
      case 'high_score': return save.stats.highScore;
      case 'powerups_used': return save.stats.powerUpsUsed;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060A14]">
      <ScreenHeader
        title="Achievements"
        subtitle={`${save.claimedAchievements.length} of ${ACHIEVEMENTS.length} milestones claimed`}
        onBack={onBack}
        coins={save.coins}
        gems={save.gems}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 overflow-y-auto nebula-scroll">
        <div className="space-y-3">
          {ACHIEVEMENTS.map((ach) => {
            const val = getMetricValue(ach.metric);
            const pct = Math.min(100, Math.round((val / ach.target) * 100));
            const done = val >= ach.target;
            const claimed = save.claimedAchievements.includes(ach.id);

            return (
              <div
                key={ach.id}
                className="rounded-xl bg-[#0D1526] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <Trophy className={`w-5 h-5 mt-0.5 shrink-0 ${claimed ? 'text-emerald-300' : done ? 'text-amber-300' : 'text-slate-600'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base text-white">{ach.title}</h3>
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        {Math.min(val, ach.target).toLocaleString()}/{ach.target.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
                    <div className="mt-2.5 w-full max-w-sm h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${claimed ? 'bg-emerald-400' : 'bg-amber-300'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-xs font-mono tabular-nums text-right">
                    <div className="text-amber-200">+{ach.rewardCoins} coins</div>
                    <div className="text-cyan-200">+{ach.rewardGems} gems</div>
                  </div>
                  {claimed ? (
                    <span className="px-3 py-1.5 text-xs font-medium text-emerald-300 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Claimed
                    </span>
                  ) : done ? (
                    <button
                      onClick={() => onClaim(ach.id)}
                      className="px-4 py-2 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 text-xs text-slate-500 font-mono tabular-nums">{pct}%</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

// ==========================================================
// SETTINGS SCREEN
// ==========================================================
export function SettingsScreen({
  save,
  onUpdateSettings,
  onResetSave,
  onBack,
}: {
  save: SaveData;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSave: () => void;
  onBack: () => void;
}) {
  const s = save.settings;
  const toggle = (key: keyof GameSettings) => {
    onUpdateSettings({ ...s, [key]: !s[key] });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060A14]">
      <ScreenHeader
        title="Settings"
        subtitle="Audio, haptics, and accessibility preferences"
        onBack={onBack}
        coins={save.coins}
        gems={save.gems}
      />

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 py-7 overflow-y-auto nebula-scroll space-y-6">
        <section className="rounded-2xl bg-[#0D1526] border border-white/10 p-6 space-y-5">
          <h2 className="font-display text-lg text-amber-200">Audio</h2>
          <SettingToggle
            label="Sound Effects"
            desc="Chimes, portal jumps, pops, and boss impacts"
            checked={s.soundEnabled}
            onChange={() => toggle('soundEnabled')}
          />
          <SettingSlider
            label="SFX Volume"
            value={s.sfxVolume}
            onChange={(v) => onUpdateSettings({ ...s, sfxVolume: v })}
          />
          <SettingToggle
            label="Ambient Music"
            desc="Adaptive synthesized soundscape unique to each world"
            checked={s.musicEnabled}
            onChange={() => toggle('musicEnabled')}
          />
          <SettingSlider
            label="Music Volume"
            value={s.musicVolume}
            onChange={(v) => onUpdateSettings({ ...s, musicVolume: v })}
          />
        </section>

        <section className="rounded-2xl bg-[#0D1526] border border-white/10 p-6 space-y-5">
          <h2 className="font-display text-lg text-amber-200">Accessibility & Controls</h2>
          <SettingToggle
            label="Colorblind Symbols"
            desc="Render unique geometric glyphs inside every colored orb"
            checked={s.colorblindMode}
            onChange={() => toggle('colorblindMode')}
          />
          <SettingToggle
            label="Extended Aim Guide"
            desc="Show longer trajectory bounces and portal exit lines"
            checked={s.extendedAim}
            onChange={() => toggle('extendedAim')}
          />
          <SettingToggle
            label="Haptic Feedback"
            desc="Subtle tactile vibration on supported mobile devices"
            checked={s.hapticsEnabled}
            onChange={() => toggle('hapticsEnabled')}
          />
          <SettingToggle
            label="Screen Shake"
            desc="Impact recoil on Nova explosions and Boss strikes"
            checked={s.screenShake}
            onChange={() => toggle('screenShake')}
          />
          <SettingToggle
            label="Reduced Motion"
            desc="Minimize flashing bursts and ambient animations"
            checked={s.reducedMotion}
            onChange={() => toggle('reducedMotion')}
          />
        </section>

        <section className="rounded-2xl bg-[#0D1526] border border-white/10 p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base text-white">Local Progress Storage</h2>
            <p className="text-xs text-slate-400 mt-0.5">All stars, unlocks, and settings save offline on this device.</p>
          </div>
          <button
            onClick={onResetSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Save
          </button>
        </section>
      </main>
    </div>
  );
}

function SettingToggle({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="text-sm font-medium text-white">{label}</div>
        <div className="text-xs text-slate-400">{desc}</div>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${checked ? 'bg-amber-300' : 'bg-white/15'}`}
      >
        <span
          className={`block w-4.5 h-4.5 rounded-full bg-slate-950 transition-transform ${checked ? 'translate-x-5.5' : 'translate-x-1'}`}
        />
      </button>
    </div>
  );
}

function SettingSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <span className="text-xs text-slate-300 w-28">{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 accent-amber-300 cursor-pointer"
      />
      <span className="font-mono text-xs text-slate-400 tabular-nums w-9 text-right">{Math.round(value * 100)}%</span>
    </div>
  );
}

// ==========================================================
// PLAYER PROFILE SCREEN
// ==========================================================
export function ProfileScreen({
  save,
  onRename,
  onBack,
}: {
  save: SaveData;
  onRename: (name: string) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState(save.playerName);
  const st = save.stats;

  return (
    <div className="min-h-screen flex flex-col bg-[#060A14]">
      <ScreenHeader
        title="Explorer Profile"
        subtitle="Career progress, mastery statistics, and callsign"
        onBack={onBack}
        coins={save.coins}
        gems={save.gems}
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-5 sm:px-8 py-7 overflow-y-auto nebula-scroll space-y-6">
        <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-6 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-24 h-24 rounded-2xl overflow-hidden border border-amber-300/40 shrink-0 bg-slate-900">
            <img src={EXPLORER_AVATAR_URL} alt="Cosmic Explorer Portrait" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="text-xs text-amber-300">{save.explorerRank}</div>
            <div className="mt-2 flex flex-col sm:flex-row items-center gap-2.5">
              <input
                type="text"
                value={name}
                maxLength={24}
                onChange={(e) => setName(e.target.value)}
                className="bg-white/6 border border-white/15 rounded-lg px-3 py-1.5 text-base font-display text-white focus:outline-none focus:border-amber-300"
              />
              <button
                onClick={() => name.trim() && onRename(name.trim())}
                className="px-4 py-1.5 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                Save Name
              </button>
            </div>
            <div className="mt-2 text-xs text-slate-400">
              Total Stars: <span className="font-mono text-amber-200 tabular-nums">{st.totalStars}</span> · Daily Streak: <span className="font-mono text-emerald-300 tabular-nums">{save.dailyStreak} days</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            ['Chapters Cleared', st.levelsCleared],
            ['High Score', st.highScore.toLocaleString()],
            ['Best Combo', `${st.maxCombo}×`],
            ['Bosses Defeated', st.bossesDefeated],
            ['Sprites Rescued', st.creaturesRescued],
            ['Crystals Lit', st.crystalsActivated],
            ['Orbs Cleared', st.bubblesPopped.toLocaleString()],
            ['Power-Ups Used', st.powerUpsUsed],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl bg-[#0D1526] border border-white/10 p-4">
              <div className="text-xs text-slate-400">{label}</div>
              <div className="font-mono text-xl font-semibold text-white mt-1 tabular-nums">{value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-5">
          <h3 className="font-display text-base text-amber-200 mb-3">Mode Best Scores</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-400">Classic</div>
              <div className="font-mono text-white tabular-nums mt-0.5">{st.bestClassicScore.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Endless</div>
              <div className="font-mono text-white tabular-nums mt-0.5">{st.bestEndlessScore.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Time Blitz</div>
              <div className="font-mono text-white tabular-nums mt-0.5">{st.bestTimeScore.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Daily</div>
              <div className="font-mono text-white tabular-nums mt-0.5">{st.bestDailyScore.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
