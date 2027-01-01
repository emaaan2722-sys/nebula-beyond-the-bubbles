import { WORLD_MAP, WORLDS } from './worlds';
import type { BubbleColorId, BubbleKind, GameModeId, GravityDir, GridCellSpec, LevelConfig, LevelObjective, PortalPair, WorldId } from './types';

// Deterministic PRNG for crisp handcrafted & daily levels
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rowCols(row: number, baseCols: number): number {
  return row % 2 === 1 ? baseCols - 1 : baseCols;
}

function buildPattern(
  cols: number,
  rows: number,
  colorCount: number,
  seed: number,
  style: 'arch' | 'diamond' | 'waves' | 'pillars' | 'rings' | 'boss_crown' | 'spiral' | 'citadel'
): GridCellSpec[] {
  const rng = mulberry32(seed);
  const cells: GridCellSpec[] = [];

  for (let r = 0; r < rows; r++) {
    const cMax = rowCols(r, cols);
    for (let c = 0; c < cMax; c++) {
      const cx = (c + (r % 2 === 1 ? 0.5 : 0)) / (cols - 1);
      let keep = true;
      let colorIdx = Math.floor(rng() * colorCount);

      if (style === 'arch') {
        if (r >= rows - 2 && cx > 0.3 && cx < 0.7) keep = false;
        colorIdx = (Math.floor(cx * colorCount) + Math.floor(r / 2)) % colorCount;
      } else if (style === 'diamond') {
        const dist = Math.abs(cx - 0.5) * 2 + Math.abs(r / rows - 0.45) * 1.4;
        if (dist > 1.28) keep = false;
        colorIdx = (Math.floor((cx + r * 0.14) * colorCount)) % colorCount;
      } else if (style === 'waves') {
        const wave = Math.sin(cx * Math.PI * 2) * 1.2;
        if (r > rows - 1.5 + wave) keep = false;
        colorIdx = (r + (c % 2 === 0 ? 0 : 1)) % colorCount;
      } else if (style === 'pillars') {
        if (r >= 2 && (c === Math.floor(cMax / 2) || c === Math.floor(cMax / 2) - 1)) keep = false;
        colorIdx = (Math.floor(c / 2) + Math.floor(r / 2)) % colorCount;
      } else if (style === 'rings') {
        const dx = cx - 0.5;
        const dy = (r / Math.max(1, rows)) - 0.45;
        const d = Math.hypot(dx, dy);
        if (d > 0.58) keep = false;
        colorIdx = Math.floor(d * 8) % colorCount;
      } else if (style === 'boss_crown') {
        const dx = cx - 0.5;
        if (r < 2 && Math.abs(dx) < 0.18) keep = false; // Boss core pocket
        if (r >= 2 && r <= 4 && Math.abs(dx) < 0.14) keep = false;
        if (r === rows - 1 && (c === 0 || c === cMax - 1)) keep = false;
        colorIdx = (Math.floor((cx * 4) + r) % colorCount);
      } else if (style === 'spiral') {
        colorIdx = (c + r * 2) % colorCount;
        if ((r + c) % 7 === 0 && r > 1) keep = false;
      } else if (style === 'citadel') {
        if (r >= 3 && (c === 2 || c === cMax - 3)) keep = false;
        colorIdx = Math.floor((r + Math.floor(c / 2)) % colorCount);
      }

      if (keep) {
        cells.push({
          row: r,
          col: c,
          color: (colorIdx % colorCount) as BubbleColorId,
          kind: 'normal',
        });
      }
    }
  }

  return cells;
}

function injectSpecial(
  cells: GridCellSpec[],
  kind: BubbleKind,
  count: number,
  seed: number,
  preferBottom = false
) {
  const rng = mulberry32(seed);
  const pool = cells
    .filter((c) => !c.kind || c.kind === 'normal')
    .sort((a, b) => (preferBottom ? b.row - a.row : rng() - 0.5));
  let placed = 0;
  for (let i = 0; i < pool.length && placed < count; i++) {
    if (preferBottom && i % 2 === 1 && pool.length > count * 2) continue;
    pool[i].kind = kind;
    if (kind === 'barrier') pool[i].hp = 2;
    placed++;
  }
}

const CHAPTER_TITLES: Record<WorldId, Array<{ title: string; subtitle: string; style: Parameters<typeof buildPattern>[4]; gravity: GravityDir; shift: boolean; portals: PortalPair[]; objective: 'clear' | 'rescue' | 'crystal' | 'star' | 'barrier' | 'boss'; reactions: BubbleKind[] }>> = {
  nebula: [
    { title: 'Starlight Dawn', subtitle: 'Awaken the outer ring', style: 'arch', gravity: 'down', shift: false, portals: [], objective: 'clear', reactions: ['nova'] },
    { title: 'Twin Drift', subtitle: 'First dimensional gateway', style: 'waves', gravity: 'down', shift: false, portals: [{ id: 'p1', a: { x: 0.14, y: 0.56 }, b: { x: 0.86, y: 0.28 }, color: '#5B9DF5' }], objective: 'star', reactions: ['splitter'] },
    { title: 'Lyra Beacon', subtitle: 'Illuminate three dormant stars', style: 'diamond', gravity: 'down', shift: false, portals: [], objective: 'crystal', reactions: ['nova', 'frost'] },
    { title: 'Lost Voyagers', subtitle: 'Rescue sprites caught in drift', style: 'pillars', gravity: 'down', shift: true, portals: [{ id: 'p2', a: { x: 0.5, y: 0.6 }, b: { x: 0.5, y: 0.22 }, color: '#E8B85B' }], objective: 'rescue', reactions: ['splitter'] },
    { title: 'Binary Rift', subtitle: 'Chain reactions through twin portals', style: 'spiral', gravity: 'down', shift: true, portals: [{ id: 'p3', a: { x: 0.15, y: 0.62 }, b: { x: 0.85, y: 0.24 }, color: '#9B6CF5' }], objective: 'barrier', reactions: ['nova', 'frost', 'splitter'] },
    { title: 'Astral Warden', subtitle: 'World Guardian Encounter', style: 'boss_crown', gravity: 'down', shift: true, portals: [{ id: 'pb1', a: { x: 0.12, y: 0.5 }, b: { x: 0.88, y: 0.5 }, color: '#E8B85B' }], objective: 'boss', reactions: ['nova', 'splitter'] },
  ],
  crystal: [
    { title: 'Quartz Threshold', subtitle: 'Shatter the outer seal', style: 'diamond', gravity: 'down', shift: false, portals: [], objective: 'crystal', reactions: ['frost'] },
    { title: 'Echo Chambers', subtitle: 'Refract orbs through prisms', style: 'pillars', gravity: 'down', shift: false, portals: [{ id: 'cp1', a: { x: 0.18, y: 0.54 }, b: { x: 0.82, y: 0.28 }, color: '#5ED3C6' }], objective: 'barrier', reactions: ['nova'] },
    { title: 'Amethyst Vault', subtitle: 'Recover crystal star relics', style: 'citadel', gravity: 'down', shift: true, portals: [], objective: 'star', reactions: ['splitter', 'frost'] },
    { title: 'Shattered Nave', subtitle: 'Awaken the prism sanctuaries', style: 'rings', gravity: 'down', shift: true, portals: [{ id: 'cp2', a: { x: 0.14, y: 0.58 }, b: { x: 0.86, y: 0.58 }, color: '#D8A2F7' }], objective: 'crystal', reactions: ['nova', 'splitter'] },
    { title: 'Spire Resonance', subtitle: 'Break through twin rune barriers', style: 'spiral', gravity: 'down', shift: true, portals: [], objective: 'barrier', reactions: ['frost', 'nova'] },
    { title: 'Prism Monarch', subtitle: 'World Guardian Encounter', style: 'boss_crown', gravity: 'down', shift: true, portals: [{ id: 'cpb', a: { x: 0.16, y: 0.45 }, b: { x: 0.84, y: 0.45 }, color: '#5ED3C6' }], objective: 'boss', reactions: ['nova', 'frost'] },
  ],
  forest: [
    { title: 'Moss Canopy', subtitle: 'First breath of the grove', style: 'waves', gravity: 'down', shift: false, portals: [], objective: 'rescue', reactions: ['splitter'] },
    { title: 'Floating Roots', subtitle: 'Upward drift awakens the vines', style: 'arch', gravity: 'up', shift: true, portals: [], objective: 'star', reactions: ['nova'] },
    { title: 'Spore Lanterns', subtitle: 'Guide light through hollow trunks', style: 'pillars', gravity: 'down', shift: true, portals: [{ id: 'fp1', a: { x: 0.2, y: 0.6 }, b: { x: 0.8, y: 0.24 }, color: '#63D98B' }], objective: 'crystal', reactions: ['splitter', 'frost'] },
    { title: 'Hollow Sanctum', subtitle: 'Free trapped forest sprites', style: 'rings', gravity: 'left', shift: true, portals: [], objective: 'rescue', reactions: ['nova', 'splitter'] },
    { title: 'Monolith Bloom', subtitle: 'Open the ancient stone seal', style: 'citadel', gravity: 'down', shift: true, portals: [{ id: 'fp2', a: { x: 0.15, y: 0.5 }, b: { x: 0.85, y: 0.25 }, color: '#F0BC5E' }], objective: 'barrier', reactions: ['frost', 'nova', 'splitter'] },
    { title: 'Elder Canopy', subtitle: 'World Guardian Encounter', style: 'boss_crown', gravity: 'down', shift: true, portals: [{ id: 'fpb', a: { x: 0.13, y: 0.52 }, b: { x: 0.87, y: 0.3 }, color: '#63D98B' }], objective: 'boss', reactions: ['nova', 'splitter'] },
  ],
  frozen: [
    { title: 'Glacier Ridge', subtitle: 'Crisp cascades of ice', style: 'arch', gravity: 'down', shift: false, portals: [], objective: 'clear', reactions: ['frost'] },
    { title: 'Aurora Slip', subtitle: 'Frost reacts through crosswinds', style: 'diamond', gravity: 'right', shift: true, portals: [], objective: 'crystal', reactions: ['frost', 'nova'] },
    { title: 'Shattered Shelf', subtitle: 'Crack dense ice barriers', style: 'citadel', gravity: 'down', shift: true, portals: [{ id: 'frp1', a: { x: 0.16, y: 0.56 }, b: { x: 0.84, y: 0.24 }, color: '#84C9F5' }], objective: 'barrier', reactions: ['frost', 'splitter'] },
    { title: 'Polar Echo', subtitle: 'Collect frozen starlight shards', style: 'spiral', gravity: 'left', shift: true, portals: [], objective: 'star', reactions: ['nova', 'frost'] },
    { title: 'Whiteout Rift', subtitle: 'Rescue sprites sealed in glass', style: 'rings', gravity: 'down', shift: true, portals: [{ id: 'frp2', a: { x: 0.15, y: 0.44 }, b: { x: 0.85, y: 0.44 }, color: '#94F2DC' }], objective: 'rescue', reactions: ['frost', 'nova', 'splitter'] },
    { title: 'Glacier Archon', subtitle: 'World Guardian Encounter', style: 'boss_crown', gravity: 'down', shift: true, portals: [{ id: 'frpb', a: { x: 0.14, y: 0.5 }, b: { x: 0.86, y: 0.5 }, color: '#84C9F5' }], objective: 'boss', reactions: ['frost', 'nova'] },
  ],
  atlantis: [
    { title: 'Sunken Archway', subtitle: 'Buoyant pearls rise softly', style: 'waves', gravity: 'up', shift: true, portals: [], objective: 'star', reactions: ['splitter'] },
    { title: 'Tidal Columns', subtitle: 'Dual currents carry your shot', style: 'pillars', gravity: 'down', shift: true, portals: [{ id: 'ap1', a: { x: 0.14, y: 0.6 }, b: { x: 0.86, y: 0.26 }, color: '#4FD6D6' }], objective: 'crystal', reactions: ['nova', 'frost'] },
    { title: 'Coral Vault', subtitle: 'Rescue deep-sea sprites', style: 'diamond', gravity: 'down', shift: true, portals: [], objective: 'rescue', reactions: ['splitter', 'nova'] },
    { title: 'Sunken Astrolabe', subtitle: 'Break ancient marble barriers', style: 'citadel', gravity: 'right', shift: true, portals: [{ id: 'ap2', a: { x: 0.2, y: 0.55 }, b: { x: 0.8, y: 0.22 }, color: '#F0BC66' }], objective: 'barrier', reactions: ['nova', 'frost', 'splitter'] },
    { title: 'Abyssal Sanctum', subtitle: 'Awaken every relic core', style: 'spiral', gravity: 'up', shift: true, portals: [{ id: 'ap3', a: { x: 0.14, y: 0.42 }, b: { x: 0.86, y: 0.42 }, color: '#4FD6D6' }], objective: 'crystal', reactions: ['nova', 'splitter'] },
    { title: 'Abyssal Leviathan', subtitle: 'Final Guardian Encounter', style: 'boss_crown', gravity: 'down', shift: true, portals: [{ id: 'apb', a: { x: 0.13, y: 0.48 }, b: { x: 0.87, y: 0.48 }, color: '#F0BC66' }], objective: 'boss', reactions: ['nova', 'frost', 'splitter'] },
  ],
};

function buildStoryLevels(): LevelConfig[] {
  const levels: LevelConfig[] = [];
  let globalNumber = 1;

  for (const world of WORLDS) {
    const specs = CHAPTER_TITLES[world.id];
    specs.forEach((spec, idx) => {
      const cols = 10;
      const rows = spec.objective === 'boss' ? 5 : Math.min(7, 4 + Math.floor((idx + world.index) / 2));
      const colorCount = Math.min(6, 4 + (world.index >= 2 || idx >= 3 ? 1 : 0) + (world.index >= 4 || idx === 5 ? 1 : 0));
      const seed = globalNumber * 9173 + world.index * 313;
      const cells = buildPattern(cols, rows, colorCount, seed, spec.style);

      // Inject reaction bubbles
      spec.reactions.forEach((rk, ri) => {
        injectSpecial(cells, rk, rk === 'nova' ? 2 : 1, seed + 100 + ri * 47, ri === 0);
      });

      const objectives: LevelObjective[] = [];
      let boss = undefined;

      if (spec.objective === 'clear') {
        objectives.push({ kind: 'clear', label: 'Clear Orbs', target: cells.length });
      } else if (spec.objective === 'rescue') {
        const count = Math.min(4, 2 + Math.floor((globalNumber) / 10));
        injectSpecial(cells, 'creature', count, seed + 501, true);
        objectives.push({ kind: 'rescue', label: 'Rescue Sprites', target: count });
      } else if (spec.objective === 'crystal') {
        const count = Math.min(5, 3 + Math.floor(world.index / 2));
        injectSpecial(cells, 'crystal', count, seed + 601, false);
        objectives.push({ kind: 'crystal', label: 'Activate Crystals', target: count });
      } else if (spec.objective === 'star') {
        const count = Math.min(5, 3 + Math.floor(idx / 2));
        injectSpecial(cells, 'star', count, seed + 701, true);
        objectives.push({ kind: 'star', label: 'Collect Stars', target: count });
      } else if (spec.objective === 'barrier') {
        const count = Math.min(6, 3 + Math.floor(world.index / 1.5));
        injectSpecial(cells, 'barrier', count, seed + 801, true);
        objectives.push({ kind: 'barrier', label: 'Break Barriers', target: count });
      } else if (spec.objective === 'boss') {
        boss = { ...world.boss };
        objectives.push({ kind: 'boss', label: `Defeat ${boss.name}`, target: boss.maxHp });
      }

      const moves = spec.objective === 'boss' ? 38 + world.index * 3 : Math.max(22, 26 + idx * 2 + world.index * 2);
      const baseStar = 1600 + globalNumber * 220;

      levels.push({
        id: `${world.id}_${idx + 1}`,
        number: globalNumber,
        worldId: world.id,
        mode: 'story',
        title: spec.title,
        subtitle: spec.subtitle,
        cols,
        maxRows: 12,
        colorCount,
        moves,
        timeLimitSec: 0,
        gravity: spec.gravity,
        allowGravityShift: spec.shift,
        portals: spec.portals,
        cells,
        objectives,
        boss,
        descentShotsInterval: spec.objective === 'boss' ? 0 : Math.max(5, 8 - Math.floor(world.index / 2)),
        starThresholds: [baseStar, Math.round(baseStar * 1.55), Math.round(baseStar * 2.15)],
        rewardCoins: spec.objective === 'boss' ? 280 + world.index * 60 : 95 + globalNumber * 8,
        rewardGems: spec.objective === 'boss' ? 10 + world.index * 2 : idx % 2 === 1 ? 3 : 2,
        isBossLevel: spec.objective === 'boss',
      });

      globalNumber++;
    });
  }

  return levels;
}

export const STORY_LEVELS: LevelConfig[] = buildStoryLevels();

export function getLevelById(id: string): LevelConfig | undefined {
  return STORY_LEVELS.find((l) => l.id === id);
}

export function getWorldLevels(worldId: WorldId): LevelConfig[] {
  return STORY_LEVELS.filter((l) => l.worldId === worldId);
}

export function createModeLevel(mode: GameModeId, preferredWorld: WorldId = 'nebula', bossWaveIndex = 0): LevelConfig {
  const world = WORLD_MAP[preferredWorld];
  const cols = 10;
  const now = new Date();
  const dailySeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();

  if (mode === 'classic') {
    const cells = buildPattern(cols, 5, 5, 4242, 'waves');
    injectSpecial(cells, 'nova', 2, 4255, true);
    return {
      id: 'mode_classic',
      number: 0,
      worldId: preferredWorld,
      mode: 'classic',
      title: 'Classic Sanctuary',
      subtitle: 'Pure precision clearing',
      cols,
      maxRows: 12,
      colorCount: 5,
      moves: 36,
      timeLimitSec: 0,
      gravity: 'down',
      allowGravityShift: false,
      portals: [],
      cells,
      objectives: [{ kind: 'clear', label: 'Clear All Orbs', target: cells.length }],
      descentShotsInterval: 7,
      starThresholds: [2200, 3800, 5600],
      rewardCoins: 140,
      rewardGems: 4,
    };
  }

  if (mode === 'endless') {
    const cells = buildPattern(cols, 5, 5, 9001 + Math.floor(Math.random() * 1000), 'arch');
    injectSpecial(cells, 'nova', 2, 9101, true);
    injectSpecial(cells, 'splitter', 1, 9201, true);
    return {
      id: 'mode_endless',
      number: 0,
      worldId: preferredWorld,
      mode: 'endless',
      title: 'Endless Horizon',
      subtitle: 'Survive rising waves & score high',
      cols,
      maxRows: 12,
      colorCount: 5,
      moves: 0,
      timeLimitSec: 0,
      gravity: 'down',
      allowGravityShift: true,
      portals: [{ id: 'ep1', a: { x: 0.14, y: 0.56 }, b: { x: 0.86, y: 0.28 }, color: world.accentHex }],
      cells,
      objectives: [{ kind: 'score', label: 'Reach Score Milestone', target: 5000 }],
      descentShotsInterval: 6,
      starThresholds: [3000, 6000, 10000],
      rewardCoins: 160,
      rewardGems: 5,
    };
  }

  if (mode === 'time') {
    const cells = buildPattern(cols, 6, 5, 7777 + Math.floor(Math.random() * 500), 'diamond');
    injectSpecial(cells, 'nova', 3, 7788, true);
    injectSpecial(cells, 'frost', 2, 7799, true);
    return {
      id: 'mode_time',
      number: 0,
      worldId: preferredWorld,
      mode: 'time',
      title: 'Time Challenge',
      subtitle: '90-second cosmic blitz',
      cols,
      maxRows: 12,
      colorCount: 5,
      moves: 0,
      timeLimitSec: 90,
      gravity: 'down',
      allowGravityShift: true,
      portals: [],
      cells,
      objectives: [{ kind: 'clear', label: 'Clear Before Time Runs Out', target: cells.length }],
      descentShotsInterval: 8,
      starThresholds: [2800, 4800, 7500],
      rewardCoins: 180,
      rewardGems: 5,
    };
  }

  if (mode === 'puzzle') {
    const cells = buildPattern(cols, 5, 4, 31415, 'pillars');
    injectSpecial(cells, 'crystal', 3, 31420, false);
    injectSpecial(cells, 'barrier', 3, 31430, true);
    injectSpecial(cells, 'nova', 2, 31440, true);
    return {
      id: 'mode_puzzle',
      number: 0,
      worldId: preferredWorld,
      mode: 'puzzle',
      title: 'Orb Architect',
      subtitle: 'Activate crystals in 16 precise shots',
      cols,
      maxRows: 12,
      colorCount: 4,
      moves: 16,
      timeLimitSec: 0,
      gravity: 'down',
      allowGravityShift: true,
      portals: [{ id: 'pzp', a: { x: 0.16, y: 0.56 }, b: { x: 0.84, y: 0.24 }, color: '#9B6CF5' }],
      cells,
      objectives: [{ kind: 'crystal', label: 'Activate Crystals', target: 3 }],
      descentShotsInterval: 0,
      starThresholds: [2000, 3200, 4800],
      rewardCoins: 200,
      rewardGems: 6,
    };
  }

  if (mode === 'boss_rush') {
    const w = WORLDS[bossWaveIndex % WORLDS.length];
    const cells = buildPattern(cols, 5, 5, 6000 + bossWaveIndex * 111, 'boss_crown');
    injectSpecial(cells, 'nova', 2, 6100 + bossWaveIndex, true);
    injectSpecial(cells, 'splitter', 1, 6200 + bossWaveIndex, true);
    return {
      id: `mode_boss_rush_${bossWaveIndex}`,
      number: bossWaveIndex + 1,
      worldId: w.id,
      mode: 'boss_rush',
      title: `Boss Rush ${bossWaveIndex + 1}/5`,
      subtitle: w.boss.name,
      cols,
      maxRows: 12,
      colorCount: 5,
      moves: 36,
      timeLimitSec: 0,
      gravity: 'down',
      allowGravityShift: true,
      portals: [{ id: 'brp', a: { x: 0.12, y: 0.48 }, b: { x: 0.88, y: 0.48 }, color: w.accentHex }],
      cells,
      objectives: [{ kind: 'boss', label: `Defeat ${w.boss.name}`, target: w.boss.maxHp }],
      boss: { ...w.boss },
      descentShotsInterval: 0,
      starThresholds: [3200, 5000, 7200],
      rewardCoins: 260 + bossWaveIndex * 70,
      rewardGems: 8 + bossWaveIndex * 2,
      isBossLevel: true,
      bossWaveIndex,
    };
  }

  // Daily Challenge
  const worldIdx = dailySeed % WORLDS.length;
  const dw = WORLDS[worldIdx];
  const cells = buildPattern(cols, 6, 5, dailySeed, 'spiral');
  injectSpecial(cells, 'star', 4, dailySeed + 13, true);
  injectSpecial(cells, 'nova', 2, dailySeed + 29, true);
  injectSpecial(cells, 'frost', 1, dailySeed + 41, true);
  return {
    id: `daily_${dailySeed}`,
    number: 0,
    worldId: dw.id,
    mode: 'daily',
    title: 'Daily Constellation',
    subtitle: `${dw.name} · Seeded Challenge`,
    cols,
    maxRows: 12,
    colorCount: 5,
    moves: 28,
    timeLimitSec: 0,
    gravity: dailySeed % 3 === 0 ? 'up' : 'down',
    allowGravityShift: true,
    portals: [{ id: 'dp', a: { x: 0.16, y: 0.56 }, b: { x: 0.84, y: 0.28 }, color: dw.accentHex }],
    cells,
    objectives: [{ kind: 'star', label: 'Collect Star Relics', target: 4 }],
    descentShotsInterval: 7,
    starThresholds: [2600, 4400, 6600],
    rewardCoins: 350,
    rewardGems: 12,
  };
}
