import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Coins,
  Gem,
  Play,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine } from './game/audio';
import { ACHIEVEMENTS, DAILY_REWARDS, SHOP_ITEMS } from './game/economy';
import { createModeLevel, getLevelById, STORY_LEVELS } from './game/levels';
import {
  notifyGameplayStart,
  notifyGameplayStop,
  notifyVictoryCelebration,
  requestPortalRewardedAd,
} from './game/portalAds';
import {
  computeExplorerRank,
  createDefaultSave,
  getTodayKey,
  loadSaveData,
  persistSaveData,
} from './game/storage';
import type {
  GameModeId,
  GameSettings,
  HudSnapshot,
  LevelConfig,
  LevelResult,
  PowerUpId,
  SaveData,
  ScreenId,
  WorldId,
} from './game/types';
import { EXPLORER_AVATAR_URL, GAME_MODES, WORLD_MAP, WORLDS } from './game/worlds';
import { GameHUD } from './components/GameHUD';
import {
  DailyRewardModal,
  PauseModal,
  ResultModal,
  SponsorBonusModal,
} from './components/Modals';
import { PhaserCanvas, type PhaserCanvasHandle } from './components/PhaserCanvas';
import {
  AchievementsScreen,
  LevelsScreen,
  ProfileScreen,
  SettingsScreen,
  ShopScreen,
  WorldsScreen,
} from './components/SecondaryScreens';
import { NebulaCrest } from './components/WorldIcon';

const DEFAULT_HUD: HudSnapshot = {
  score: 0,
  movesLeft: 30,
  timeLeftSec: 0,
  combo: 0,
  maxCombo: 0,
  evolutionTier: 0,
  evolutionCharge: 0,
  worldEnergy: 0,
  gravity: 'down',
  allowGravityShift: false,
  shieldActive: false,
  freezeTimeLeftSec: 0,
  activePowerUp: null,
  objectives: [],
  currentColor: 0,
  nextColor: 1,
  shotsUntilDescent: 0,
  descentInterval: 0,
  levelTitle: '',
  levelSubtitle: '',
  mode: 'story',
  worldId: 'nebula',
  waveNumber: 1,
  hintText: null,
  isPaused: false,
};

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [previousScreen, setPreviousScreen] = useState<ScreenId>('menu');
  const [selectedWorldId, setSelectedWorldId] = useState<WorldId>('nebula');
  const [activeLevel, setActiveLevel] = useState<LevelConfig>(() => STORY_LEVELS[0]);
  const [restartKey, setRestartKey] = useState(0);
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [isPaused, setIsPaused] = useState(false);
  const [levelResult, setLevelResult] = useState<LevelResult | null>(null);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [showSponsorModal, setShowSponsorModal] = useState(false);
  const [adClaimedForResult, setAdClaimedForResult] = useState(false);
  const [worldIntroToast, setWorldIntroToast] = useState<string | null>(null);

  const phaserRef = useRef<PhaserCanvasHandle | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  // Sync audio settings & register offline service worker
  useEffect(() => {
    audioEngine.updateSettings(save.settings);
  }, [save.settings]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Smooth splash auto-transition
  useEffect(() => {
    if (screen !== 'splash') return;
    const t = window.setTimeout(() => setScreen('menu'), 1650);
    return () => window.clearTimeout(t);
  }, [screen]);

  // Global gameplay keyboard shortcuts (1-8 power-ups, Escape/P pause)
  useEffect(() => {
    if (screen !== 'gameplay') return;
    const keys: PowerUpId[] = [
      'cosmic_bomb',
      'rainbow_orb',
      'plasma_laser',
      'black_hole',
      'time_freeze',
      'bubble_splitter',
      'gravity_controller',
      'energy_shield',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      if (levelResult) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        setIsPaused((prev) => {
          const next = !prev;
          phaserRef.current?.setPaused(next);
          return next;
        });
      } else {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < keys.length) {
          phaserRef.current?.activatePowerUp(keys[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, levelResult]);

  const canClaimDaily = save.lastDailyClaimDate !== getTodayKey();

  const activeBackgroundUrl = useMemo(() => {
    if (save.equippedBackground && save.equippedBackground !== 'world') {
      const customWorld = WORLD_MAP[save.equippedBackground as WorldId];
      if (customWorld) return customWorld.backgroundUrl;
    }
    return WORLD_MAP[activeLevel.worldId].backgroundUrl;
  }, [save.equippedBackground, activeLevel.worldId]);

  const startLevel = useCallback((lvl: LevelConfig) => {
    audioEngine.playButton();
    setActiveLevel(lvl);
    setSelectedWorldId(lvl.worldId);
    setLevelResult(null);
    setAdClaimedForResult(false);
    setIsPaused(false);
    setRestartKey((k) => k + 1);
    setScreen('gameplay');
    notifyGameplayStart();
    const worldName = WORLD_MAP[lvl.worldId].name;
    setWorldIntroToast(`${worldName} · ${lvl.title}`);
    window.setTimeout(() => setWorldIntroToast(null), 2400);
  }, []);

  const handleQuickPlay = () => {
    // Resume first uncompleted story level, or Chapter 1
    const nextStory = STORY_LEVELS.find((l) => !(save.levelStars[l.id] > 0)) || STORY_LEVELS[0];
    startLevel(nextStory);
  };

  const handleStartMode = (mode: GameModeId) => {
    if (mode === 'story') {
      audioEngine.playButton();
      setScreen('worlds');
      return;
    }
    const lvl = createModeLevel(mode, selectedWorldId, 0);
    startLevel(lvl);
  };

  const handleLevelComplete = useCallback(
    (result: LevelResult) => {
      let isNewBest = false;
      updateSave((prev) => {
        const prevBest = prev.levelBestScore[result.level.id] || 0;
        isNewBest = result.score > prevBest;

        const levelBestScore = { ...prev.levelBestScore };
        if (isNewBest) levelBestScore[result.level.id] = result.score;

        const levelStars = { ...prev.levelStars };
        if (result.victory && result.level.mode === 'story') {
          const prevStars = levelStars[result.level.id] || 0;
          if (result.stars > prevStars) levelStars[result.level.id] = result.stars;
        }

        const totalStars = Object.values(levelStars).reduce((a, b) => a + b, 0);
        const levelsCleared = Object.keys(levelStars).length;

        const nextStats = {
          ...prev.stats,
          levelsCleared,
          totalStars,
          maxCombo: Math.max(prev.stats.maxCombo, result.maxCombo),
          bossesDefeated: prev.stats.bossesDefeated + (result.bossDefeated ? 1 : 0),
          creaturesRescued: prev.stats.creaturesRescued + result.creaturesRescued,
          crystalsActivated: prev.stats.crystalsActivated + result.crystalsActivated,
          bubblesPopped: prev.stats.bubblesPopped + result.bubblesPopped,
          powerUpsUsed: prev.stats.powerUpsUsed + result.powerUpsUsed,
          highScore: Math.max(prev.stats.highScore, result.score),
          bestClassicScore:
            result.level.mode === 'classic'
              ? Math.max(prev.stats.bestClassicScore, result.score)
              : prev.stats.bestClassicScore,
          bestEndlessScore:
            result.level.mode === 'endless'
              ? Math.max(prev.stats.bestEndlessScore, result.score)
              : prev.stats.bestEndlessScore,
          bestTimeScore:
            result.level.mode === 'time'
              ? Math.max(prev.stats.bestTimeScore, result.score)
              : prev.stats.bestTimeScore,
          bestDailyScore:
            result.level.mode === 'daily'
              ? Math.max(prev.stats.bestDailyScore, result.score)
              : prev.stats.bestDailyScore,
        };

        return {
          ...prev,
          coins: prev.coins + result.coinsEarned,
          gems: prev.gems + result.gemsEarned,
          levelBestScore,
          levelStars,
          explorerRank: computeExplorerRank(totalStars),
          dailyChallengeDate: result.level.mode === 'daily' ? getTodayKey() : prev.dailyChallengeDate,
          dailyChallengeCompleted:
            result.level.mode === 'daily' && result.victory ? true : prev.dailyChallengeCompleted,
          stats: nextStats,
        };
      });

      notifyGameplayStop();
      if (result.victory) notifyVictoryCelebration();
      setLevelResult({ ...result, isNewBest });
    },
    [updateSave]
  );

  const handlePowerUpConsume = useCallback(
    (id: PowerUpId): boolean => {
      if ((saveRef.current.powerUps[id] || 0) <= 0) return false;
      updateSave((prev) => ({
        ...prev,
        powerUps: {
          ...prev.powerUps,
          [id]: Math.max(0, (prev.powerUps[id] || 0) - 1),
        },
      }));
      return true;
    },
    [updateSave]
  );

  const handleGetPowerUpCount = useCallback((id: PowerUpId) => {
    return saveRef.current.powerUps[id] || 0;
  }, []);

  const handleGetNextLevelId = useCallback((currentId: string) => {
    const idx = STORY_LEVELS.findIndex((l) => l.id === currentId);
    if (idx >= 0 && idx < STORY_LEVELS.length - 1) return STORY_LEVELS[idx + 1].id;
    return undefined;
  }, []);

  const handlePurchase = (itemId: string, currency: 'coins' | 'gems') => {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    const price = currency === 'coins' ? item.priceCoins : item.priceGems;
    if (price === undefined) return;
    audioEngine.playObjective();
    updateSave((prev) => {
      if ((currency === 'coins' ? prev.coins : prev.gems) < price) return prev;
      const next: SaveData = {
        ...prev,
        coins: currency === 'coins' ? prev.coins - price : prev.coins,
        gems: currency === 'gems' ? prev.gems - price : prev.gems,
      };
      if (item.category === 'powerup' && item.powerUpId) {
        next.powerUps = {
          ...prev.powerUps,
          [item.powerUpId]: (prev.powerUps[item.powerUpId] || 0) + (item.grantAmount || 1),
        };
      } else if (item.category === 'skin') {
        next.ownedSkins = Array.from(new Set([...prev.ownedSkins, item.id]));
        next.equippedSkin = item.id;
      } else if (item.category === 'trail') {
        next.ownedTrails = Array.from(new Set([...prev.ownedTrails, item.id]));
        next.equippedTrail = item.id;
      } else if (item.category === 'background') {
        next.ownedBackgrounds = Array.from(new Set([...prev.ownedBackgrounds, item.id]));
        next.equippedBackground = item.worldId || 'world';
      }
      return next;
    });
  };

  const handleEquip = (itemId: string, category: 'skin' | 'trail' | 'background') => {
    audioEngine.playButton();
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    updateSave((prev) => {
      if (category === 'skin') return { ...prev, equippedSkin: itemId };
      if (category === 'trail') return { ...prev, equippedTrail: itemId };
      return { ...prev, equippedBackground: item?.worldId || 'world' };
    });
  };

  const handleClaimAchievement = (id: string) => {
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return;
    audioEngine.playObjective();
    updateSave((prev) => {
      if (prev.claimedAchievements.includes(id)) return prev;
      return {
        ...prev,
        coins: prev.coins + ach.rewardCoins,
        gems: prev.gems + ach.rewardGems,
        claimedAchievements: [...prev.claimedAchievements, id],
      };
    });
  };

  const handleClaimDaily = () => {
    if (!canClaimDaily) return;
    const reward = DAILY_REWARDS[save.dailyStreak % DAILY_REWARDS.length];
    audioEngine.playVictory();
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + reward.coins,
      gems: prev.gems + reward.gems,
      dailyStreak: prev.dailyStreak + 1,
      lastDailyClaimDate: getTodayKey(),
    }));
    setShowDailyModal(false);
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    updateSave((prev) => ({ ...prev, settings: nextSettings }));
  };

  const rootMotionClass = save.settings.reducedMotion ? 'reduced-motion' : '';

  // ==========================================================
  // 1. ANIMATED SPLASH SCREEN
  // ==========================================================
  if (screen === 'splash') {
    return (
      <div
        onClick={() => {
          audioEngine.unlock();
          setScreen('menu');
        }}
        className={`fixed inset-0 bg-[#060A14] flex flex-col items-center justify-center p-6 cursor-pointer overflow-hidden ${rootMotionClass}`}
      >
        <div className="absolute inset-0 opacity-35">
          <img
            src={WORLDS[0].backgroundUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060A14] via-[#060A14]/60 to-[#060A14]/80" />
        </div>

        <div className="relative z-10 flex flex-col items-center text-center animate-fade-in-up">
          <div className="animate-float-slow">
            <NebulaCrest size={92} />
          </div>
          <h1 className="font-display text-4xl sm:text-6xl tracking-[0.14em] text-amber-100 mt-6">
            Nebula
          </h1>
          <p className="text-sm sm:text-base tracking-[0.26em] text-amber-200/80 mt-2">
            Beyond the Bubbles
          </p>
          <p className="text-xs text-slate-400 mt-10">Tap anywhere to begin</p>
        </div>
      </div>
    );
  }

  // ==========================================================
  // 2. GAMEPLAY SCREEN
  // ==========================================================
  if (screen === 'gameplay') {
    const nextLvl =
      levelResult?.level.mode === 'boss_rush' && levelResult.victory && (levelResult.level.bossWaveIndex ?? 0) < 4
        ? createModeLevel('boss_rush', selectedWorldId, (levelResult.level.bossWaveIndex ?? 0) + 1)
        : levelResult?.nextLevelId
          ? getLevelById(levelResult.nextLevelId)
          : undefined;

    return (
      <div className={`relative w-screen h-screen overflow-hidden bg-[#060A14] ${rootMotionClass}`}>
        {/* Dynamic living world background */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src={activeBackgroundUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-all duration-700"
            style={{
              filter: `brightness(${0.58 + hud.worldEnergy * 0.28}) saturate(${0.92 + hud.worldEnergy * 0.26})`,
            }}
          />
          <div
            className="absolute inset-0"
            style={{ background: WORLD_MAP[activeLevel.worldId].overlayTint }}
          />
        </div>

        {/* Phaser Canvas */}
        <div className="relative z-10 w-full h-full pt-[72px] pb-[66px]">
          <PhaserCanvas
            ref={phaserRef}
            level={activeLevel}
            settings={save.settings}
            equippedSkin={save.equippedSkin}
            equippedTrail={save.equippedTrail}
            restartKey={restartKey}
            callbacks={{
              onHudUpdate: setHud,
              onLevelComplete: handleLevelComplete,
              onPowerUpConsume: handlePowerUpConsume,
              getPowerUpCount: handleGetPowerUpCount,
              getNextLevelId: handleGetNextLevelId,
            }}
          />
        </div>

        {/* Cinematic World Intro Banner */}
        {worldIntroToast && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center animate-fade-in-up">
            <div className="px-6 py-2 rounded-xl bg-[#080E1C]/86 border border-amber-300/30 font-display text-sm tracking-wide text-amber-200 shadow-xl">
              {worldIntroToast}
            </div>
          </div>
        )}

        {/* HUD Overlay */}
        <GameHUD
          hud={hud}
          powerUpCounts={save.powerUps}
          soundEnabled={save.settings.soundEnabled}
          onPause={() => {
            setIsPaused(true);
            phaserRef.current?.setPaused(true);
          }}
          onToggleSound={() =>
            handleUpdateSettings({ ...save.settings, soundEnabled: !save.settings.soundEnabled })
          }
          onUsePowerUp={(id) => phaserRef.current?.activatePowerUp(id)}
          onCycleGravity={() => phaserRef.current?.cycleGravity()}
          onSwap={() => phaserRef.current?.swapOrbs()}
        />

        {/* Pause Modal */}
        {isPaused && !levelResult && (
          <PauseModal
            levelTitle={activeLevel.title}
            onResume={() => {
              setIsPaused(false);
              phaserRef.current?.setPaused(false);
            }}
            onRestart={() => startLevel(activeLevel)}
            onSettings={() => {
              setPreviousScreen('gameplay');
              setScreen('settings');
            }}
            onQuit={() => {
              setIsPaused(false);
              setScreen(activeLevel.mode === 'story' ? 'levels' : 'menu');
            }}
          />
        )}

        {/* Victory / Defeat Modal */}
        {levelResult && (
          <ResultModal
            result={levelResult}
            onNext={nextLvl ? () => startLevel(nextLvl) : undefined}
            onRestart={() => startLevel(activeLevel)}
            onMenu={() => {
              setLevelResult(null);
              setScreen(activeLevel.mode === 'story' ? 'levels' : 'menu');
            }}
            onBonusAd={() => {
              requestPortalRewardedAd().then(({ handledByPortal, rewarded }) => {
                if (handledByPortal) {
                  if (rewarded) {
                    setAdClaimedForResult(true);
                    audioEngine.playObjective();
                    updateSave((prev) => ({
                      ...prev,
                      coins: prev.coins + 120,
                      gems: prev.gems + 2,
                    }));
                  }
                } else {
                  setShowSponsorModal(true);
                }
              });
            }}
            adClaimed={adClaimedForResult}
          />
        )}

        {showSponsorModal && (
          <SponsorBonusModal
            onCancel={() => setShowSponsorModal(false)}
            onComplete={() => {
              setShowSponsorModal(false);
              setAdClaimedForResult(true);
              audioEngine.playObjective();
              updateSave((prev) => ({
                ...prev,
                coins: prev.coins + 120,
                gems: prev.gems + 2,
              }));
            }}
          />
        )}
      </div>
    );
  }

  // ==========================================================
  // 3-8. SECONDARY SCREENS
  // ==========================================================
  if (screen === 'worlds') {
    return (
      <div className={rootMotionClass}>
        <WorldsScreen
          save={save}
          onSelectWorld={(w) => {
            audioEngine.playButton();
            setSelectedWorldId(w);
            setScreen('levels');
          }}
          onBack={() => setScreen('menu')}
        />
      </div>
    );
  }

  if (screen === 'levels') {
    return (
      <div className={rootMotionClass}>
        <LevelsScreen
          worldId={selectedWorldId}
          save={save}
          onSelectLevel={startLevel}
          onBack={() => setScreen('worlds')}
        />
      </div>
    );
  }

  if (screen === 'shop') {
    return (
      <div className={rootMotionClass}>
        <ShopScreen
          save={save}
          onPurchase={handlePurchase}
          onEquip={handleEquip}
          onBack={() => setScreen('menu')}
        />
      </div>
    );
  }

  if (screen === 'achievements') {
    return (
      <div className={rootMotionClass}>
        <AchievementsScreen
          save={save}
          onClaim={handleClaimAchievement}
          onBack={() => setScreen('menu')}
        />
      </div>
    );
  }

  if (screen === 'settings') {
    return (
      <div className={rootMotionClass}>
        <SettingsScreen
          save={save}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={() => {
            const fresh = createDefaultSave();
            persistSaveData(fresh);
            setSave(fresh);
          }}
          onBack={() => setScreen(previousScreen === 'gameplay' ? 'gameplay' : 'menu')}
        />
      </div>
    );
  }

  if (screen === 'profile') {
    return (
      <div className={rootMotionClass}>
        <ProfileScreen
          save={save}
          onRename={(playerName) => updateSave((prev) => ({ ...prev, playerName }))}
          onBack={() => setScreen('menu')}
        />
      </div>
    );
  }

  // ==========================================================
  // 9. CINEMATIC MAIN MENU (Default)
  // ==========================================================
  return (
    <div className={`relative min-h-screen w-full overflow-x-hidden bg-[#060A14] flex flex-col ${rootMotionClass}`}>
      {/* Full-bleed painterly backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src={WORLD_MAP[selectedWorldId].backgroundUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060A14]/92 via-[#060A14]/70 to-[#060A14]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060A14] via-transparent to-[#060A14]/55" />
      </div>

      {/* 3-Zone Top Bar Contract */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark */}
        <button
          onClick={() => setScreen('menu')}
          className="font-display text-xl tracking-[0.14em] text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Nebula
        </button>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
          <button onClick={() => setScreen('worlds')} className="hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            Worlds
          </button>
          <button onClick={() => setScreen('shop')} className="hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            Shop
          </button>
          <button onClick={() => setScreen('achievements')} className="hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            Achievements
          </button>
          <button onClick={() => setScreen('profile')} className="hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            Profile
          </button>
          <button
            onClick={() => {
              setPreviousScreen('menu');
              setScreen('settings');
            }}
            className="hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Settings
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          onClick={handleQuickPlay}
          className="px-4 py-2 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Play
        </button>
      </header>

      {/* Hero Center */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-6 sm:py-10 flex flex-col justify-between gap-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center my-auto">
          {/* Left Hero Copy & Primary CTA */}
          <div className="lg:col-span-7 animate-fade-in-up">
            <div className="flex items-center gap-3 text-xs sm:text-sm text-amber-200/90">
              <span>{save.explorerRank}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" /> {save.stats.totalStars} Stars
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Coins className="w-3.5 h-3.5" /> {save.coins.toLocaleString()}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-cyan-200">
                <Gem className="w-3.5 h-3.5" /> {save.gems.toLocaleString()}
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl xl:text-7xl tracking-[0.06em] text-white mt-4 leading-[1.08]">
              Nebula: Beyond the Bubbles
            </h1>
            <p className="text-base sm:text-lg text-slate-300 mt-4 max-w-xl leading-relaxed">
              Restore harmony across five living cosmic realms with gravity-shifting shots, dimensional portals, evolving orbs, and world guardian battles.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={handleQuickPlay}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-semibold text-base transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-amber-950/30"
              >
                <Play className="w-5 h-5 fill-current" /> Continue Story
              </button>
              <button
                onClick={() => setScreen('worlds')}
                className="px-6 py-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white font-medium text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Worlds
              </button>
              <button
                onClick={() => setShowDailyModal(true)}
                className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  canClaimDaily
                    ? 'bg-amber-300/15 border-amber-300/50 text-amber-200 hover:bg-amber-300/22'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Calendar className="w-4 h-4" />
                {canClaimDaily ? 'Claim Daily Supply' : 'Daily Supply'}
              </button>
              <button
                onClick={() =>
                  handleUpdateSettings({
                    ...save.settings,
                    soundEnabled: !save.settings.soundEnabled,
                    musicEnabled: !save.settings.soundEnabled,
                  })
                }
                aria-label="Toggle Audio"
                className="p-3.5 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 text-slate-200 transition-colors cursor-pointer"
              >
                {save.settings.soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
              </button>
            </div>
          </div>

          {/* Right Game Modes Panel */}
          <div className="lg:col-span-5 bg-[#080E1C]/78 backdrop-blur-md border border-white/12 rounded-2xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg text-amber-100">Game Modes</h2>
              <button
                onClick={() => setScreen('profile')}
                className="flex items-center gap-2 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                <img
                  src={EXPLORER_AVATAR_URL}
                  alt={save.playerName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border border-amber-300/40"
                />
                <span>{save.playerName}</span>
              </button>
            </div>

            <div className="divide-y divide-white/8">
              {GAME_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleStartMode(m.id)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left group hover:bg-white/[0.03] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white group-hover:text-amber-200 transition-colors">
                      {m.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">{m.subtitle}</div>
                  </div>
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/5 group-hover:bg-amber-300 group-hover:text-slate-950 text-slate-300 transition-colors shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom World Preview Switcher + Mobile Nav */}
        <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-white/10">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 nebula-scroll">
            {WORLDS.map((w) => (
              <button
                key={w.id}
                onClick={() => setSelectedWorldId(w.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedWorldId === w.id
                    ? 'bg-white/14 text-amber-200 border border-amber-300/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {w.name}
              </button>
            ))}
          </div>

          {/* Mobile secondary nav links */}
          <div className="flex md:hidden items-center justify-between gap-3 text-xs text-slate-300">
            <button onClick={() => setScreen('worlds')} className="cursor-pointer">Worlds</button>
            <button onClick={() => setScreen('shop')} className="cursor-pointer">Shop</button>
            <button onClick={() => setScreen('achievements')} className="cursor-pointer">Achievements</button>
            <button onClick={() => setScreen('profile')} className="cursor-pointer">Profile</button>
            <button
              onClick={() => {
                setPreviousScreen('menu');
                setScreen('settings');
              }}
              className="cursor-pointer"
            >
              Settings
            </button>
          </div>
        </footer>
      </main>

      {showDailyModal && (
        <DailyRewardModal
          streak={save.dailyStreak}
          canClaim={canClaimDaily}
          onClaim={handleClaimDaily}
          onClose={() => setShowDailyModal(false)}
        />
      )}
    </div>
  );
}
