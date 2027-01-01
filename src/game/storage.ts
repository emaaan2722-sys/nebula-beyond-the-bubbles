import type { PowerUpId, SaveData } from './types';

const STORAGE_KEY = 'nebula_beyond_the_bubbles_save_v1';

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultSave(): SaveData {
  const powerUps: Record<PowerUpId, number> = {
    cosmic_bomb: 3,
    rainbow_orb: 3,
    plasma_laser: 2,
    black_hole: 2,
    time_freeze: 2,
    bubble_splitter: 2,
    gravity_controller: 2,
    energy_shield: 2,
  };

  return {
    playerName: 'Lyra Vance',
    explorerRank: 'Starlight Scout',
    coins: 500,
    gems: 18,
    levelStars: {},
    levelBestScore: {},
    powerUps,
    ownedSkins: ['skin_celestial'],
    equippedSkin: 'skin_celestial',
    ownedTrails: ['trail_stardust'],
    equippedTrail: 'trail_stardust',
    ownedBackgrounds: ['bg_world'],
    equippedBackground: 'bg_world',
    claimedAchievements: [],
    dailyStreak: 0,
    lastDailyClaimDate: '',
    dailyChallengeDate: '',
    dailyChallengeCompleted: false,
    stats: {
      levelsCleared: 0,
      totalStars: 0,
      maxCombo: 0,
      bossesDefeated: 0,
      creaturesRescued: 0,
      crystalsActivated: 0,
      bubblesPopped: 0,
      powerUpsUsed: 0,
      shotsFired: 0,
      highScore: 0,
      bestEndlessScore: 0,
      bestTimeScore: 0,
      bestClassicScore: 0,
      bestDailyScore: 0,
      bossRushBest: 0,
    },
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      sfxVolume: 0.72,
      musicVolume: 0.36,
      hapticsEnabled: true,
      colorblindMode: false,
      reducedMotion: false,
      screenShake: true,
      extendedAim: false,
    },
  };
}

export function computeExplorerRank(totalStars: number): string {
  if (totalStars >= 75) return 'Astral Sovereign';
  if (totalStars >= 55) return 'Nebula Archivist';
  if (totalStars >= 35) return 'Cosmic Voyager';
  if (totalStars >= 20) return 'Orb Weaver';
  if (totalStars >= 8) return 'Stardust Navigator';
  return 'Starlight Scout';
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const defaults = createDefaultSave();
    return {
      ...defaults,
      ...parsed,
      powerUps: { ...defaults.powerUps, ...(parsed.powerUps || {}) },
      stats: { ...defaults.stats, ...(parsed.stats || {}) },
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0 ? parsed.ownedSkins : defaults.ownedSkins,
      ownedTrails: Array.isArray(parsed.ownedTrails) && parsed.ownedTrails.length > 0 ? parsed.ownedTrails : defaults.ownedTrails,
      ownedBackgrounds:
        Array.isArray(parsed.ownedBackgrounds) && parsed.ownedBackgrounds.length > 0
          ? parsed.ownedBackgrounds
          : defaults.ownedBackgrounds,
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      levelStars: parsed.levelStars || {},
      levelBestScore: parsed.levelBestScore || {},
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Handle storage quota gracefully
  }
}
