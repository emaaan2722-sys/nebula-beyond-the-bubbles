export type ScreenId =
  | 'splash'
  | 'menu'
  | 'worlds'
  | 'levels'
  | 'gameplay'
  | 'shop'
  | 'achievements'
  | 'settings'
  | 'profile';

export type WorldId =
  | 'nebula'
  | 'crystal'
  | 'forest'
  | 'frozen'
  | 'atlantis';

export type GameModeId =
  | 'story'
  | 'classic'
  | 'endless'
  | 'time'
  | 'puzzle'
  | 'boss_rush'
  | 'daily';

export type BubbleColorId = 0 | 1 | 2 | 3 | 4 | 5;

export type BubbleKind =
  | 'normal'
  | 'frost'      // Reaction: freezes nearby ring into shatterable glass orbs
  | 'splitter'   // Reaction: fires 3 micro-orbs on burst
  | 'nova'       // Reaction: chain explosion radius
  | 'barrier'    // Magic barrier stone: takes 2 hits or power-up/blast to shatter
  | 'creature'   // Objective: trapped cosmic sprite to rescue
  | 'crystal'    // Objective: dormant energy crystal to activate
  | 'star'       // Objective: star relic to collect
  | 'boss_core'; // Boss target core inside shield

export type EvolutionTier = 0 | 1 | 2 | 3; // Normal -> Charged -> Nova -> Celestial

export type GravityDir = 'down' | 'up' | 'left' | 'right';

export type PowerUpId =
  | 'cosmic_bomb'
  | 'rainbow_orb'
  | 'plasma_laser'
  | 'black_hole'
  | 'time_freeze'
  | 'bubble_splitter'
  | 'gravity_controller'
  | 'energy_shield';

export interface PortalPair {
  id: string;
  a: { x: number; y: number }; // normalized 0..1 within playfield
  b: { x: number; y: number };
  color: string;
}

export interface BossConfig {
  name: string;
  title: string;
  maxHp: number;
  shieldCount: number;
  attackIntervalMs: number;
  colorHex: number;
  accentHex: number;
  weaknessHint: string;
}

export type ObjectiveKind = 'clear' | 'rescue' | 'crystal' | 'star' | 'barrier' | 'boss' | 'score' | 'survive';

export interface LevelObjective {
  kind: ObjectiveKind;
  label: string;
  target: number;
}

export interface GridCellSpec {
  row: number;
  col: number;
  color: BubbleColorId;
  kind?: BubbleKind;
  hp?: number;
}

export interface LevelConfig {
  id: string;
  number: number;
  worldId: WorldId;
  mode: GameModeId;
  title: string;
  subtitle: string;
  cols: number;
  maxRows: number;
  colorCount: number;
  moves: number;          // 0 for unlimited (e.g. endless/time)
  timeLimitSec: number;   // 0 for untimed
  gravity: GravityDir;
  allowGravityShift: boolean;
  portals: PortalPair[];
  cells: GridCellSpec[];
  objectives: LevelObjective[];
  boss?: BossConfig;
  descentShotsInterval: number; // 0 = no descent
  starThresholds: [number, number, number];
  rewardCoins: number;
  rewardGems: number;
  isBossLevel?: boolean;
  bossWaveIndex?: number;
}

export interface WorldDef {
  id: WorldId;
  index: number;
  name: string;
  subtitle: string;
  lore: string;
  signatureMechanic: string;
  backgroundUrl: string;
  accentHex: string;
  secondaryHex: string;
  overlayTint: string;
  bubblePalette: string[];     // 6 distinct harmonious colors
  bubbleRimPalette: string[];  // 6 highlight colors
  bubbleStyle: 'nebula' | 'facet' | 'botanical' | 'frost' | 'pearl';
  particleStyle: 'stars' | 'shards' | 'spores' | 'snow' | 'bubbles';
  musicRootHz: number;
  musicScale: number[];        // semitone offsets
  unlockStars: number;
  boss: BossConfig;
  rewardTitle: string;
}

export interface PowerUpDef {
  id: PowerUpId;
  name: string;
  shortName: string;
  description: string;
  costCoins: number;
  costGems: number;
  keyBind: string;
  accentHex: string;
}

export interface ShopItem {
  id: string;
  category: 'skin' | 'trail' | 'background' | 'powerup';
  name: string;
  description: string;
  priceCoins?: number;
  priceGems?: number;
  previewColor: string;
  previewSecondary?: string;
  powerUpId?: PowerUpId;
  grantAmount?: number;
  worldId?: WorldId;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  metric: 'levels_cleared' | 'total_stars' | 'max_combo' | 'bosses_defeated' | 'creatures_rescued' | 'crystals_activated' | 'high_score' | 'powerups_used';
  target: number;
  rewardCoins: number;
  rewardGems: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;      // 0..1
  musicVolume: number;    // 0..1
  hapticsEnabled: boolean;
  colorblindMode: boolean;
  reducedMotion: boolean;
  screenShake: boolean;
  extendedAim: boolean;
}

export interface PlayerStats {
  levelsCleared: number;
  totalStars: number;
  maxCombo: number;
  bossesDefeated: number;
  creaturesRescued: number;
  crystalsActivated: number;
  bubblesPopped: number;
  powerUpsUsed: number;
  shotsFired: number;
  highScore: number;
  bestEndlessScore: number;
  bestTimeScore: number;
  bestClassicScore: number;
  bestDailyScore: number;
  bossRushBest: number;
}

export interface SaveData {
  playerName: string;
  explorerRank: string;
  coins: number;
  gems: number;
  levelStars: Record<string, number>;
  levelBestScore: Record<string, number>;
  powerUps: Record<PowerUpId, number>;
  ownedSkins: string[];
  equippedSkin: string;
  ownedTrails: string[];
  equippedTrail: string;
  ownedBackgrounds: string[];
  equippedBackground: string; // 'world' or specific worldId
  claimedAchievements: string[];
  dailyStreak: number;
  lastDailyClaimDate: string; // YYYY-MM-DD
  dailyChallengeDate: string;
  dailyChallengeCompleted: boolean;
  stats: PlayerStats;
  settings: GameSettings;
}

export interface HudSnapshot {
  score: number;
  movesLeft: number;
  timeLeftSec: number;
  combo: number;
  maxCombo: number;
  evolutionTier: EvolutionTier;
  evolutionCharge: number; // 0..1
  worldEnergy: number;     // 0..1 living environment progress
  gravity: GravityDir;
  allowGravityShift: boolean;
  shieldActive: boolean;
  freezeTimeLeftSec: number;
  activePowerUp: PowerUpId | null;
  objectives: Array<{
    kind: ObjectiveKind;
    label: string;
    current: number;
    target: number;
    done: boolean;
  }>;
  boss?: {
    name: string;
    hp: number;
    maxHp: number;
    shieldsLeft: number;
    attackProgress: number; // 0..1
  };
  currentColor: BubbleColorId;
  nextColor: BubbleColorId;
  shotsUntilDescent: number;
  descentInterval: number;
  levelTitle: string;
  levelSubtitle: string;
  mode: GameModeId;
  worldId: WorldId;
  waveNumber: number;
  hintText: string | null;
  isPaused: boolean;
}

export interface LevelResult {
  victory: boolean;
  level: LevelConfig;
  score: number;
  stars: number;
  coinsEarned: number;
  gemsEarned: number;
  maxCombo: number;
  bubblesPopped: number;
  creaturesRescued: number;
  crystalsActivated: number;
  bossDefeated: boolean;
  powerUpsUsed: number;
  isNewBest: boolean;
  nextLevelId?: string;
}
