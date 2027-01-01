import Phaser from 'phaser';
import { audioEngine } from '../audio';
import { COLORBLIND_SYMBOLS, WORLD_MAP } from '../worlds';
import type {
  BubbleColorId,
  BubbleKind,
  EvolutionTier,
  GameSettings,
  GravityDir,
  HudSnapshot,
  LevelConfig,
  LevelResult,
  PowerUpId,
  WorldDef,
} from '../types';

export const BOARD_W = 540;
export const BOARD_H = 860;
const WALL_LEFT = 22;
const WALL_RIGHT = 518;
const RADIUS = 24;
const DIAM = RADIUS * 2;
const ROW_H = RADIUS * Math.sqrt(3);
const LAUNCHER_X = BOARD_W / 2;
const LAUNCHER_Y = 768;
const BASE_CEIL_Y = 112;
const DANGER_Y = 678;
const SHOT_SPEED = 980;
const MAX_COLS = 10;

interface GridBubble {
  id: number;
  row: number;
  col: number;
  color: BubbleColorId;
  kind: BubbleKind;
  hp: number;
  sprite: Phaser.GameObjects.Image;
  badge?: Phaser.GameObjects.Text;
  halo?: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  bobPhase: number;
}

interface ActiveProjectile {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColorId;
  powerUp: PowerUpId | null;
  evolution: EvolutionTier;
  bounces: number;
  portalCooldown: number;
  isMicro?: boolean;
  trailTimer: number;
}

interface PooledParticle {
  sprite: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  gravityScale: number;
}

interface AmbientMote {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  speed: number;
  drift: number;
  phase: number;
  baseAlpha: number;
  baseScale: number;
}

interface FloatingBubble {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotSpeed: number;
  life: number;
}

export interface SceneCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelComplete: (result: LevelResult) => void;
  onPowerUpConsume: (id: PowerUpId) => boolean;
  getPowerUpCount: (id: PowerUpId) => number;
  getNextLevelId: (currentId: string) => string | undefined;
}

export interface SceneInitPayload {
  level: LevelConfig;
  settings: GameSettings;
  equippedSkin: string;
  equippedTrail: string;
  callbacks: SceneCallbacks;
}

export class NebulaScene extends Phaser.Scene {
  private level!: LevelConfig;
  private world!: WorldDef;
  private settings!: GameSettings;
  private equippedSkin = 'skin_celestial';
  private equippedTrail = 'trail_stardust';
  private callbacks!: SceneCallbacks;

  private grid: Map<string, GridBubble> = new Map();
  private nextBubbleUid = 1;

  private ceilY = BASE_CEIL_Y;
  private ceilingOffsetRows = 0;
  private shotsSinceDescent = 0;
  private shotsFired = 0;
  private score = 0;
  private movesLeft = 30;
  private timeLeftSec = 0;
  private combo = 0;
  private maxCombo = 0;
  private evolutionTier: EvolutionTier = 0;
  private evolutionCharge = 0;
  private gravity: GravityDir = 'down';
  private shieldActive = false;
  private freezeTimeLeftSec = 0;
  private activePowerUp: PowerUpId | null = null;

  private bubblesPopped = 0;
  private creaturesRescued = 0;
  private crystalsActivated = 0;
  private starsCollected = 0;
  private barriersBroken = 0;
  private powerUpsUsed = 0;
  private bossDefeated = false;
  private waveNumber = 1;
  private endlessScoreTarget = 5000;

  private currentColor: BubbleColorId = 0;
  private nextColor: BubbleColorId = 1;
  private aimAngle = -Math.PI / 2;
  private isPointerDown = false;
  private projectiles: ActiveProjectile[] = [];
  private isResolving = false;
  private isPaused = false;
  private gameEnded = false;
  private hintText: string | null = null;
  private hintTimer = 0;

  // Boss state
  private bossHp = 0;
  private bossMaxHp = 0;
  private bossShields = 0;
  private bossMaxShields = 0;
  private bossAttackTimer = 0;
  private bossContainer?: Phaser.GameObjects.Container;
  private bossCoreGraphic?: Phaser.GameObjects.Graphics;
  private bossShieldGraphic?: Phaser.GameObjects.Graphics;
  private bossSpin = 0;
  private bossHitFlash = 0;

  // Graphics layers
  private livingLayer!: Phaser.GameObjects.Graphics;
  private wallGraphic!: Phaser.GameObjects.Graphics;
  private portalGraphic!: Phaser.GameObjects.Graphics;
  private aimGraphic!: Phaser.GameObjects.Graphics;
  private fxGraphic!: Phaser.GameObjects.Graphics;
  private launcherGraphic!: Phaser.GameObjects.Graphics;
  private currentOrbSprite!: Phaser.GameObjects.Image;
  private nextOrbSprite!: Phaser.GameObjects.Image;
  private launcherGlow!: Phaser.GameObjects.Graphics;
  private dangerLineGraphic!: Phaser.GameObjects.Graphics;

  private particlePool: PooledParticle[] = [];
  private ambientMotes: AmbientMote[] = [];
  private fallingBubbles: FloatingBubble[] = [];
  private hudEmitTimer = 0;
  private timeAccum = 0;
  private beamEffects: Array<{ x1: number; y1: number; x2: number; y2: number; color: number; life: number; maxLife: number }> = [];
  private ringEffects: Array<{ x: number; y: number; r: number; maxR: number; color: number; life: number; maxLife: number }> = [];
  private vortexEffects: Array<{ x: number; y: number; life: number; maxLife: number }> = [];
  private popTexts: Array<{ text: Phaser.GameObjects.Text; vy: number; life: number; maxLife: number }> = [];

  constructor() {
    super({ key: 'NebulaScene' });
  }

  public init(data: SceneInitPayload) {
    this.level = data.level;
    this.world = WORLD_MAP[data.level.worldId];
    this.settings = { ...data.settings };
    this.equippedSkin = data.equippedSkin;
    this.equippedTrail = data.equippedTrail;
    this.callbacks = data.callbacks;

    this.grid.clear();
    this.projectiles = [];
    this.fallingBubbles = [];
    this.beamEffects = [];
    this.ringEffects = [];
    this.vortexEffects = [];
    this.popTexts = [];

    this.ceilY = BASE_CEIL_Y;
    this.ceilingOffsetRows = 0;
    this.shotsSinceDescent = 0;
    this.shotsFired = 0;
    this.score = 0;
    this.movesLeft = data.level.moves;
    this.timeLeftSec = data.level.timeLimitSec;
    this.combo = 0;
    this.maxCombo = 0;
    this.evolutionTier = 0;
    this.evolutionCharge = 0;
    this.gravity = data.level.gravity;
    this.shieldActive = false;
    this.freezeTimeLeftSec = 0;
    this.activePowerUp = null;
    this.bubblesPopped = 0;
    this.creaturesRescued = 0;
    this.crystalsActivated = 0;
    this.starsCollected = 0;
    this.barriersBroken = 0;
    this.powerUpsUsed = 0;
    this.bossDefeated = false;
    this.waveNumber = 1;
    this.isResolving = false;
    this.isPaused = false;
    this.gameEnded = false;
    this.hintTimer = 4.2;

    if (data.level.boss) {
      this.bossHp = data.level.boss.maxHp;
      this.bossMaxHp = data.level.boss.maxHp;
      this.bossShields = data.level.boss.shieldCount;
      this.bossMaxShields = data.level.boss.shieldCount;
      this.bossAttackTimer = 0;
      this.hintText = data.level.boss.weaknessHint;
    } else if (data.level.portals.length > 0) {
      this.hintText = 'Aim through the glowing portals to reach hidden clusters.';
    } else if (data.level.allowGravityShift) {
      this.hintText = 'Shift gravity anytime to curve trajectories and drop clusters.';
    } else {
      this.hintText = 'Match 3 or more orbs · Click launcher or press Space to swap.';
    }
  }

  public create() {
    this.buildProceduralTextures();

    this.livingLayer = this.add.graphics().setDepth(1);
    this.buildAmbientMotes();
    this.wallGraphic = this.add.graphics().setDepth(3);
    this.dangerLineGraphic = this.add.graphics().setDepth(4);
    this.portalGraphic = this.add.graphics().setDepth(5);
    this.aimGraphic = this.add.graphics().setDepth(8);
    this.launcherGlow = this.add.graphics().setDepth(12);
    this.launcherGraphic = this.add.graphics().setDepth(13);
    this.fxGraphic = this.add.graphics().setDepth(24);

    this.buildParticlePool();
    this.drawArenaFrame();
    this.populateInitialGrid();
    if (this.level.boss) {
      this.createBossVisual();
    }
    this.createLauncherVisual();

    this.pickInitialColors();
    this.syncLauncherSprites();

    // Pointer input
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.isPaused || this.gameEnded) return;
      this.updateAimFromPoint(p.x, p.y);
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isPaused || this.gameEnded) return;
      audioEngine.unlock();
      // Check swap orb click
      const swapX = LAUNCHER_X - 78;
      const swapY = LAUNCHER_Y + 20;
      if (Math.hypot(p.x - swapX, p.y - swapY) < 34) {
        this.swapOrbs();
        return;
      }
      this.isPointerDown = true;
      this.updateAimFromPoint(p.x, p.y);
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      if (this.isPaused || this.gameEnded) return;
      // Only fire inside board zone
      if (p.y < 92 || p.y > BOARD_H - 12) return;
      this.updateAimFromPoint(p.x, p.y);
      this.fireShot();
    });

    // Keyboard shortcuts
    this.input.keyboard?.on('keydown-SPACE', () => {
      if (!this.isPaused && !this.gameEnded) this.swapOrbs();
    });
    this.input.keyboard?.on('keydown-G', () => {
      if (!this.isPaused && !this.gameEnded && this.level.allowGravityShift) {
        this.cycleGravity();
      }
    });

    audioEngine.setWorld(this.level.worldId);
    this.emitHud();
  }

  public updateSettings(settings: GameSettings) {
    this.settings = { ...settings };
    this.refreshColorblindBadges();
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
    this.emitHud();
  }

  public swapOrbs() {
    if (this.projectiles.length > 0 || this.isResolving || this.gameEnded) return;
    const tmp = this.currentColor;
    this.currentColor = this.nextColor;
    this.nextColor = tmp;
    this.syncLauncherSprites();
    audioEngine.playButton();
    this.emitHud();
  }

  public cycleGravity() {
    if (!this.level.allowGravityShift || this.gameEnded || this.isPaused) return;
    const order: GravityDir[] = ['down', 'left', 'up', 'right'];
    const nextIdx = (order.indexOf(this.gravity) + 1) % order.length;
    this.gravity = order[nextIdx];
    audioEngine.playGravityShift();
    this.spawnRing(BOARD_W / 2, BOARD_H / 2, 260, Phaser.Display.Color.HexStringToColor(this.world.accentHex).color, 0.55);
    this.showFloatingText(BOARD_W / 2, 340, `Gravity: ${this.gravity.toUpperCase()}`, this.world.accentHex, 24);
    this.emitHud();
  }

  public activatePowerUp(id: PowerUpId) {
    if (this.gameEnded || this.isPaused) return;
    const count = this.callbacks.getPowerUpCount(id);

    // Toggle off if already armed
    if (this.activePowerUp === id) {
      this.activePowerUp = null;
      this.syncLauncherSprites();
      this.emitHud();
      return;
    }
    if (count <= 0) {
      this.showFloatingText(LAUNCHER_X, LAUNCHER_Y - 64, 'Out of charge — visit Shop', '#F0BC5E', 16);
      return;
    }

    // Instant utility power-ups
    if (id === 'time_freeze') {
      if (!this.callbacks.onPowerUpConsume(id)) return;
      this.powerUpsUsed++;
      this.freezeTimeLeftSec = 12;
      audioEngine.playReaction('frost');
      this.spawnRing(BOARD_W / 2, BOARD_H / 2, 360, 0x7ce0e8, 0.7);
      this.showFloatingText(BOARD_W / 2, 320, 'TIME FROZEN · 12s', '#7CE0E8', 24);
      this.emitHud();
      return;
    }

    if (id === 'energy_shield') {
      if (!this.callbacks.onPowerUpConsume(id)) return;
      this.powerUpsUsed++;
      this.shieldActive = true;
      audioEngine.playObjective();
      this.spawnRing(LAUNCHER_X, LAUNCHER_Y, 130, 0x6caef5, 0.5);
      this.showFloatingText(LAUNCHER_X, LAUNCHER_Y - 70, 'SHIELD ACTIVE', '#6CAEF5', 22);
      this.emitHud();
      return;
    }

    if (id === 'gravity_controller') {
      if (!this.callbacks.onPowerUpConsume(id)) return;
      this.powerUpsUsed++;
      const order: GravityDir[] = ['down', 'left', 'up', 'right'];
      this.gravity = order[(order.indexOf(this.gravity) + 1) % order.length];
      audioEngine.playGravityShift();
      this.triggerScreenShake(0.008, 220);
      this.spawnRing(BOARD_W / 2, BOARD_H / 2, 320, 0xf0bc5e, 0.65);
      // Bonus: shake loose 2 lowest edge bubbles
      const lowest = Array.from(this.grid.values())
        .filter((b) => b.kind === 'normal')
        .sort((a, b) => b.row - a.row)
        .slice(0, 2);
      lowest.forEach((b) => {
        this.popSingleBubble(b, true);
      });
      this.dropFloatingClusters();
      this.showFloatingText(BOARD_W / 2, 320, `GRAVITY → ${this.gravity.toUpperCase()}`, '#F0BC5E', 24);
      this.checkEndState();
      this.emitHud();
      return;
    }

    // Launcher-armed power-ups
    this.activePowerUp = id;
    audioEngine.playButton();
    this.syncLauncherSprites();
    this.emitHud();
  }

  // ==========================================================
  // Procedural high-craft 3D glass-like bubble textures
  // ==========================================================
  private buildProceduralTextures() {
    // 6 world-themed color orbs
    for (let i = 0; i < 6; i++) {
      const key = `orb_c${i}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      const tex = this.textures.createCanvas(key, 64, 64);
      if (!tex) continue;
      const ctx = tex.getContext();
      this.paintOrbCanvas(
        ctx,
        this.world.bubblePalette[i],
        this.world.bubbleRimPalette[i],
        this.equippedSkin,
        false
      );
      tex.refresh();
    }

    // Rainbow orb
    this.makeSpecialOrbTexture('orb_rainbow', (ctx) => {
      const cx = 32;
      const cy = 32;
      const g = ctx.createConicGradient(0, cx, cy);
      g.addColorStop(0, '#E05A6D');
      g.addColorStop(0.2, '#F0B84D');
      g.addColorStop(0.4, '#3ECFA0');
      g.addColorStop(0.6, '#4A9DF8');
      g.addColorStop(0.8, '#9B6CF5');
      g.addColorStop(1, '#E05A6D');
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      // Glass dome overlay
      const dome = ctx.createRadialGradient(24, 20, 4, cx, cy, 27);
      dome.addColorStop(0, 'rgba(255,255,255,0.88)');
      dome.addColorStop(0.35, 'rgba(255,255,255,0.18)');
      dome.addColorStop(0.85, 'rgba(10,16,32,0.18)');
      dome.addColorStop(1, 'rgba(255,255,255,0.65)');
      ctx.fillStyle = dome;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFF7D6';
      ctx.stroke();
      ctx.restore();
    });

    // Cosmic Bomb
    this.makeSpecialOrbTexture('orb_bomb', (ctx) => {
      const g = ctx.createRadialGradient(26, 22, 4, 32, 32, 26);
      g.addColorStop(0, '#FFF1C2');
      g.addColorStop(0.25, '#F08846');
      g.addColorStop(0.65, '#4A1F2D');
      g.addColorStop(1, '#1A0D18');
      ctx.beginPath();
      ctx.arc(32, 32, 26, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#F5C76B';
      ctx.stroke();
      // Inner star core
      this.drawStarPath(ctx, 32, 32, 6, 13, 6);
      ctx.fillStyle = '#FFE4A3';
      ctx.fill();
    });

    // Black Hole
    this.makeSpecialOrbTexture('orb_blackhole', (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 28);
      g.addColorStop(0, '#040308');
      g.addColorStop(0.45, '#190D2E');
      g.addColorStop(0.75, '#8B66F0');
      g.addColorStop(1, 'rgba(155, 114, 242, 0.15)');
      ctx.beginPath();
      ctx.arc(32, 32, 27, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#C9B3FF';
      ctx.beginPath();
      ctx.ellipse(32, 32, 24, 9, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Plasma Laser Orb
    this.makeSpecialOrbTexture('orb_laser', (ctx) => {
      const g = ctx.createRadialGradient(26, 24, 3, 32, 32, 26);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, '#7DE2FF');
      g.addColorStop(0.75, '#2567B8');
      g.addColorStop(1, '#13305C');
      ctx.beginPath();
      ctx.arc(32, 32, 25, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#D9F6FF';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(29, 10, 6, 44);
      ctx.fillRect(10, 29, 44, 6);
    });

    // Barrier stone
    this.makeSpecialOrbTexture('orb_barrier', (ctx) => {
      const g = ctx.createLinearGradient(10, 10, 54, 54);
      g.addColorStop(0, '#78849C');
      g.addColorStop(0.5, '#3E485C');
      g.addColorStop(1, '#202634');
      ctx.beginPath();
      this.drawHexPath(ctx, 32, 32, 26);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#A8B5CC';
      ctx.stroke();
      ctx.strokeStyle = '#536078';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      this.drawHexPath(ctx, 32, 32, 16);
      ctx.stroke();
    });

    // Soft glow particle
    if (!this.textures.exists('fx_particle')) {
      const tex = this.textures.createCanvas('fx_particle', 32, 32);
      if (tex) {
        const ctx = tex.getContext();
        const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 32);
        tex.refresh();
      }
    }
  }

  private makeSpecialOrbTexture(key: string, drawFn: (ctx: CanvasRenderingContext2D) => void) {
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.createCanvas(key, 64, 64);
    if (!tex) return;
    drawFn(tex.getContext());
    tex.refresh();
  }

  private paintOrbCanvas(
    ctx: CanvasRenderingContext2D,
    baseHex: string,
    rimHex: string,
    skinId: string,
    flat: boolean
  ) {
    const cx = 32;
    const cy = 32;
    const r = 25;

    ctx.clearRect(0, 0, 64, 64);

    // Subtle outer ambient shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();

    // Base 3D sphere gradient
    const g = ctx.createRadialGradient(cx - 8, cy - 9, 3, cx, cy, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.24, rimHex);
    g.addColorStop(0.62, baseHex);
    g.addColorStop(1, this.darkenHex(baseHex, 0.45));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = flat ? baseHex : g;
    ctx.fill();

    // Skin-specific artistry
    if (skinId === 'skin_crystal' || this.world.bubbleStyle === 'facet') {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      this.drawHexPath(ctx, cx, cy, r * 0.72);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.72);
      ctx.lineTo(cx, cy + r * 0.72);
      ctx.moveTo(cx - r * 0.62, cy - r * 0.36);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.36);
      ctx.stroke();
    } else if (skinId === 'skin_pearl' || this.world.bubbleStyle === 'pearl') {
      ctx.strokeStyle = 'rgba(255,255,255,0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0.2, Math.PI * 1.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 3, cy + 3, r * 0.52, Math.PI * 0.9, Math.PI * 1.85);
      ctx.stroke();
    } else if (skinId === 'skin_rune') {
      ctx.strokeStyle = 'rgba(245, 200, 108, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.9, r * 0.36, -0.45, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.world.bubbleStyle === 'frost') {
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.42)';
      ctx.lineWidth = 1.3;
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * 14, cy - Math.sin(a) * 14);
        ctx.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
        ctx.stroke();
      }
    }

    // Crisp rim outline
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.stroke();

    // Specular curved glass highlight
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy - 10, 9.5, 5.2, -0.58, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.fill();

    // Secondary bottom bounce glow
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy + 14, 7, 3.2, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fill();
    ctx.restore();
  }

  private drawHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private drawStarPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  private darkenHex(hex: string, factor: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const r = Math.max(0, Math.round(((num >> 16) & 255) * factor));
    const g = Math.max(0, Math.round(((num >> 8) & 255) * factor));
    const b = Math.max(0, Math.round((num & 255) * factor));
    return `rgb(${r},${g},${b})`;
  }

  // ==========================================================
  // Grid geometry & helpers
  // ==========================================================
  private cellKey(row: number, col: number): string {
    return `${row},${col}`;
  }

  private maxColsForRow(row: number): number {
    return (row + this.ceilingOffsetRows) % 2 === 1 ? MAX_COLS - 1 : MAX_COLS;
  }

  private gridToWorld(row: number, col: number): { x: number; y: number } {
    const isOdd = (row + this.ceilingOffsetRows) % 2 === 1;
    const rowWidth = (MAX_COLS - 1) * DIAM;
    const baseLeft = (BOARD_W - rowWidth) / 2;
    const x = baseLeft + col * DIAM + (isOdd ? RADIUS : 0);
    const y = this.ceilY + RADIUS + row * ROW_H;
    return { x, y };
  }

  private getNeighbors(row: number, col: number): Array<{ row: number; col: number }> {
    const isOdd = (row + this.ceilingOffsetRows) % 2 === 1;
    const dirs = isOdd
      ? [
          [0, -1], [0, 1],
          [-1, 0], [-1, 1],
          [1, 0], [1, 1],
        ]
      : [
          [0, -1], [0, 1],
          [-1, -1], [-1, 0],
          [1, -1], [1, 0],
        ];
    const out: Array<{ row: number; col: number }> = [];
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= this.level.maxRows + 2) continue;
      if (nc < 0 || nc >= this.maxColsForRow(nr)) continue;
      out.push({ row: nr, col: nc });
    }
    return out;
  }

  private findClosestEmptyCell(wx: number, wy: number): { row: number; col: number } {
    const approxRow = Math.max(0, Math.round((wy - this.ceilY - RADIUS) / ROW_H));
    let bestRow = approxRow;
    let bestCol = 0;
    let bestDist = Infinity;

    for (let r = Math.max(0, approxRow - 2); r <= approxRow + 2; r++) {
      const cMax = this.maxColsForRow(r);
      for (let c = 0; c < cMax; c++) {
        if (this.grid.has(this.cellKey(r, c))) continue;
        const pos = this.gridToWorld(r, c);
        const d = Math.hypot(pos.x - wx, pos.y - wy);
        if (d < bestDist) {
          bestDist = d;
          bestRow = r;
          bestCol = c;
        }
      }
    }
    return { row: bestRow, col: bestCol };
  }

  private populateInitialGrid() {
    for (const spec of this.level.cells) {
      this.placeBubble(spec.row, spec.col, spec.color, spec.kind || 'normal', spec.hp || (spec.kind === 'barrier' ? 2 : 1));
    }
  }

  private placeBubble(row: number, col: number, color: BubbleColorId, kind: BubbleKind = 'normal', hp = 1): GridBubble {
    const key = this.cellKey(row, col);
    if (this.grid.has(key)) {
      this.removeBubbleObj(this.grid.get(key)!);
    }
    const { x, y } = this.gridToWorld(row, col);
    const texKey = kind === 'barrier' ? 'orb_barrier' : `orb_c${color}`;
    const sprite = this.add.image(x, y, texKey).setDisplaySize(DIAM - 1, DIAM - 1).setDepth(10);

    const bubble: GridBubble = {
      id: this.nextBubbleUid++,
      row,
      col,
      color,
      kind,
      hp,
      sprite,
      x,
      y,
      bobPhase: Math.random() * Math.PI * 2,
    };

    if (kind !== 'normal') {
      const halo = this.add.graphics().setDepth(9);
      bubble.halo = halo;
      this.drawBubbleHalo(bubble);
    }

    bubble.badge = this.createBubbleBadge(bubble);
    this.grid.set(key, bubble);
    return bubble;
  }

  private createBubbleBadge(b: GridBubble): Phaser.GameObjects.Text | undefined {
    let text = '';
    let color = '#FFFFFF';
    let fontSize = '18px';

    if (b.kind === 'nova') {
      text = '✺';
      color = '#FFE8A3';
      fontSize = '21px';
    } else if (b.kind === 'frost') {
      text = '❄';
      color = '#E6F9FF';
      fontSize = '19px';
    } else if (b.kind === 'splitter') {
      text = '⟁';
      color = '#D8FFE8';
      fontSize = '20px';
    } else if (b.kind === 'creature') {
      text = '◈';
      color = '#FFF5D6';
      fontSize = '21px';
    } else if (b.kind === 'crystal') {
      text = '◇';
      color = '#A6FFF2';
      fontSize = '22px';
    } else if (b.kind === 'star') {
      text = '★';
      color = '#FFE17D';
      fontSize = '21px';
    } else if (b.kind === 'barrier') {
      text = b.hp > 1 ? 'II' : 'I';
      color = '#E2E8F0';
      fontSize = '15px';
    } else if (this.settings.colorblindMode) {
      text = COLORBLIND_SYMBOLS[b.color];
      color = 'rgba(255,255,255,0.92)';
      fontSize = '16px';
    } else {
      return undefined;
    }

    return this.add
      .text(b.x, b.y, text, {
        fontFamily: 'Outfit, sans-serif',
        fontSize,
        fontStyle: '700',
        color,
        stroke: '#060A14',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(11);
  }

  private refreshColorblindBadges() {
    this.grid.forEach((b) => {
      if (b.kind === 'normal') {
        b.badge?.destroy();
        b.badge = this.createBubbleBadge(b);
      }
    });
  }

  private drawBubbleHalo(b: GridBubble) {
    if (!b.halo) return;
    b.halo.clear();
    const colorMap: Partial<Record<BubbleKind, number>> = {
      nova: 0xf5c76b,
      frost: 0x84e3ff,
      splitter: 0x63d98b,
      creature: 0xffe4a3,
      crystal: 0x5ed3c6,
      star: 0xffd666,
      barrier: 0x94a3b8,
    };
    const col = colorMap[b.kind] ?? 0xffffff;
    b.halo.lineStyle(2.5, col, 0.72);
    b.halo.strokeCircle(b.x, b.y, RADIUS + 3);
  }

  private removeBubbleObj(b: GridBubble) {
    b.sprite.destroy();
    b.badge?.destroy();
    b.halo?.destroy();
    this.grid.delete(this.cellKey(b.row, b.col));
  }

  private repositionAllGridBubbles(animate = false) {
    this.grid.forEach((b) => {
      const pos = this.gridToWorld(b.row, b.col);
      b.x = pos.x;
      b.y = pos.y;
      if (animate && !this.settings.reducedMotion) {
        this.tweens.add({ targets: b.sprite, x: pos.x, y: pos.y, duration: 180, ease: 'Quad.easeOut' });
        if (b.badge) this.tweens.add({ targets: b.badge, x: pos.x, y: pos.y, duration: 180, ease: 'Quad.easeOut' });
      } else {
        b.sprite.setPosition(pos.x, pos.y);
        b.badge?.setPosition(pos.x, pos.y);
      }
      this.drawBubbleHalo(b);
    });
  }

  // ==========================================================
  // Arena frame, living environment, particle pool, launcher
  // ==========================================================
  private drawArenaFrame() {
    this.wallGraphic.clear();
    const accent = Phaser.Display.Color.HexStringToColor(this.world.accentHex).color;
    // Translucent side rails
    this.wallGraphic.fillStyle(0x060b18, 0.35);
    this.wallGraphic.fillRect(WALL_LEFT, 82, WALL_RIGHT - WALL_LEFT, BOARD_H - 96);

    this.wallGraphic.lineStyle(2, accent, 0.42);
    this.wallGraphic.strokeLineShape(new Phaser.Geom.Line(WALL_LEFT, 82, WALL_LEFT, BOARD_H - 18));
    this.wallGraphic.strokeLineShape(new Phaser.Geom.Line(WALL_RIGHT, 82, WALL_RIGHT, BOARD_H - 18));
    this.wallGraphic.strokeLineShape(new Phaser.Geom.Line(WALL_LEFT, 82, WALL_RIGHT, 82));

    // Corner filigree
    this.wallGraphic.lineStyle(2.5, accent, 0.85);
    this.wallGraphic.strokeLineShape(new Phaser.Geom.Line(WALL_LEFT, 82, WALL_LEFT + 34, 82));
    this.wallGraphic.strokeLineShape(new Phaser.Geom.Line(WALL_RIGHT - 34, 82, WALL_RIGHT, 82));
  }

  private buildAmbientMotes() {
    this.ambientMotes = [];
    const tint = Phaser.Display.Color.HexStringToColor(this.world.secondaryHex).color;
    for (let i = 0; i < 34; i++) {
      const sprite = this.add.image(Math.random() * BOARD_W, Math.random() * BOARD_H, 'fx_particle').setDepth(2);
      const scale = 0.22 + Math.random() * 0.55;
      sprite.setScale(scale);
      sprite.setTint(i % 3 === 0 ? 0xf5d68a : tint);
      const baseAlpha = 0.16 + Math.random() * 0.32;
      sprite.setAlpha(baseAlpha);
      this.ambientMotes.push({
        sprite,
        x: sprite.x,
        y: sprite.y,
        speed: 14 + Math.random() * 28,
        drift: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        baseAlpha,
        baseScale: scale,
      });
    }
  }

  private buildParticlePool() {
    this.particlePool = [];
    for (let i = 0; i < 220; i++) {
      const sprite = this.add.image(-100, -100, 'fx_particle').setDepth(22).setVisible(false);
      sprite.setBlendMode(Phaser.BlendModes.ADD);
      this.particlePool.push({
        sprite,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.5,
        scaleStart: 1,
        scaleEnd: 0,
        gravityScale: 0.2,
      });
    }
  }

  private spawnBurst(x: number, y: number, colorHex: number, count = 14, speed = 220) {
    if (this.settings.reducedMotion) count = Math.min(count, 4);
    let spawned = 0;
    for (let i = 0; i < this.particlePool.length && spawned < count; i++) {
      const p = this.particlePool[i];
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.34;
      p.scaleStart = 0.55 + Math.random() * 0.55;
      p.scaleEnd = 0.05;
      p.gravityScale = 0.35;
      p.sprite.setPosition(x, y).setTint(colorHex).setScale(p.scaleStart).setAlpha(1).setVisible(true);
      spawned++;
    }
  }

  private spawnTrailDot(x: number, y: number, colorHex: number) {
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (p.active) continue;
      const isAurora = this.equippedTrail === 'trail_aurora';
      const isComet = this.equippedTrail === 'trail_comet';
      const isSupernova = this.equippedTrail === 'trail_supernova';
      p.active = true;
      p.x = x + (Math.random() - 0.5) * (isAurora ? 10 : 4);
      p.y = y + (Math.random() - 0.5) * (isAurora ? 10 : 4);
      p.vx = (Math.random() - 0.5) * (isSupernova ? 65 : 22);
      p.vy = (Math.random() - 0.5) * (isSupernova ? 65 : 22);
      p.life = 0;
      p.maxLife = isComet ? 0.28 : 0.22;
      p.scaleStart = isComet ? 0.85 : isAurora ? 0.72 : 0.5;
      p.scaleEnd = 0.04;
      p.gravityScale = 0;
      const tint = isComet ? 0xf5c76b : isAurora ? (Math.random() > 0.5 ? 0x7ce8d8 : 0x9a84f7) : isSupernova ? 0xe8734a : colorHex;
      p.sprite.setPosition(p.x, p.y).setTint(tint).setScale(p.scaleStart).setAlpha(0.85).setVisible(true);
      break;
    }
  }

  private spawnRing(x: number, y: number, maxR: number, color: number, duration = 0.38) {
    this.ringEffects.push({ x, y, r: 10, maxR, color, life: 0, maxLife: duration });
  }

  private showFloatingText(x: number, y: number, msg: string, color = '#FFF5D6', size = 20) {
    const t = this.add
      .text(x, y, msg, {
        fontFamily: 'Cinzel, serif',
        fontSize: `${size}px`,
        fontStyle: '700',
        color,
        stroke: '#060A14',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(30);
    this.popTexts.push({ text: t, vy: -52, life: 0, maxLife: 1.05 });
  }

  private createLauncherVisual() {
    const accent = Phaser.Display.Color.HexStringToColor(this.world.accentHex).color;
    this.launcherGraphic.clear();
    // Celestial cradle pedestal
    this.launcherGraphic.lineStyle(2, accent, 0.58);
    this.launcherGraphic.strokeCircle(LAUNCHER_X, LAUNCHER_Y, 34);
    this.launcherGraphic.strokeCircle(LAUNCHER_X, LAUNCHER_Y, 44);

    // Swap ring
    this.launcherGraphic.fillStyle(0x0b1222, 0.8);
    this.launcherGraphic.fillCircle(LAUNCHER_X - 78, LAUNCHER_Y + 20, 22);
    this.launcherGraphic.lineStyle(1.6, accent, 0.55);
    this.launcherGraphic.strokeCircle(LAUNCHER_X - 78, LAUNCHER_Y + 20, 22);

    this.add
      .text(LAUNCHER_X - 78, LAUNCHER_Y + 49, 'SWAP', {
        fontFamily: 'Outfit, sans-serif',
        fontSize: '10px',
        color: '#CBD5E1',
      })
      .setOrigin(0.5)
      .setDepth(13);

    this.currentOrbSprite = this.add.image(LAUNCHER_X, LAUNCHER_Y, 'orb_c0').setDisplaySize(DIAM - 2, DIAM - 2).setDepth(15);
    this.nextOrbSprite = this.add.image(LAUNCHER_X - 78, LAUNCHER_Y + 20, 'orb_c1').setDisplaySize(28, 28).setDepth(15);
  }

  private createBossVisual() {
    if (!this.level.boss) return;
    this.bossContainer = this.add.container(BOARD_W / 2, this.ceilY + 56).setDepth(14);
    this.bossCoreGraphic = this.add.graphics();
    this.bossShieldGraphic = this.add.graphics();
    this.bossContainer.add([this.bossShieldGraphic, this.bossCoreGraphic]);
    this.redrawBoss();
  }

  private redrawBoss() {
    if (!this.level.boss || !this.bossCoreGraphic || !this.bossShieldGraphic) return;
    this.bossCoreGraphic.clear();
    this.bossShieldGraphic.clear();

    const coreCol = this.bossHitFlash > 0 ? 0xffffff : this.level.boss.colorHex;
    const accCol = this.level.boss.accentHex;

    // Outer core aura
    this.bossCoreGraphic.fillStyle(coreCol, 0.25);
    this.bossCoreGraphic.fillCircle(0, 0, 46);
    this.bossCoreGraphic.fillStyle(0x0b1224, 0.92);
    this.bossCoreGraphic.fillCircle(0, 0, 32);
    this.bossCoreGraphic.lineStyle(3, accCol, 0.95);
    this.bossCoreGraphic.strokeCircle(0, 0, 32);

    // Inner glowing eye / crystal core
    this.bossCoreGraphic.fillStyle(coreCol, 0.9);
    this.bossCoreGraphic.fillCircle(0, 0, 15 + Math.sin(this.timeAccum * 4) * 2);
    this.bossCoreGraphic.fillStyle(0xffffff, 0.9);
    this.bossCoreGraphic.fillCircle(-4, -4, 5);

    // Orbiting protective shields
    if (this.bossShields > 0) {
      const shieldRadius = 56;
      for (let i = 0; i < this.bossShields; i++) {
        const angle = this.bossSpin + (i / this.bossShields) * Math.PI * 2;
        const sx = Math.cos(angle) * shieldRadius;
        const sy = Math.sin(angle) * shieldRadius * 0.78;
        this.bossShieldGraphic.fillStyle(accCol, 0.85);
        this.bossShieldGraphic.fillCircle(sx, sy, 8);
        this.bossShieldGraphic.lineStyle(1.5, 0xffffff, 0.9);
        this.bossShieldGraphic.strokeCircle(sx, sy, 8);
      }
    }

    // Attack telegraph ring
    const atkRatio = Math.min(1, this.bossAttackTimer / this.level.boss.attackIntervalMs);
    this.bossShieldGraphic.lineStyle(2.5, atkRatio > 0.78 ? 0xe05a6d : accCol, 0.72);
    this.bossShieldGraphic.beginPath();
    this.bossShieldGraphic.arc(0, 0, 41, -Math.PI / 2, -Math.PI / 2 + atkRatio * Math.PI * 2);
    this.bossShieldGraphic.strokePath();
  }

  private getActiveColorsInGrid(): BubbleColorId[] {
    const present = new Set<BubbleColorId>();
    this.grid.forEach((b) => {
      if (b.kind !== 'barrier') present.add(b.color);
    });
    if (present.size === 0) {
      const out: BubbleColorId[] = [];
      for (let i = 0; i < this.level.colorCount; i++) out.push(i as BubbleColorId);
      return out;
    }
    return Array.from(present);
  }

  private pickInitialColors() {
    const colors = this.getActiveColorsInGrid();
    this.currentColor = colors[Math.floor(Math.random() * colors.length)];
    this.nextColor = colors[Math.floor(Math.random() * colors.length)];
  }

  private advanceColors() {
    const colors = this.getActiveColorsInGrid();
    this.currentColor = colors.includes(this.nextColor)
      ? this.nextColor
      : colors[Math.floor(Math.random() * colors.length)];
    this.nextColor = colors[Math.floor(Math.random() * colors.length)];
    this.syncLauncherSprites();
  }

  private syncLauncherSprites() {
    if (!this.currentOrbSprite || !this.nextOrbSprite) return;
    let tex = `orb_c${this.currentColor}`;
    if (this.activePowerUp === 'rainbow_orb') tex = 'orb_rainbow';
    else if (this.activePowerUp === 'cosmic_bomb') tex = 'orb_bomb';
    else if (this.activePowerUp === 'black_hole') tex = 'orb_blackhole';
    else if (this.activePowerUp === 'plasma_laser') tex = 'orb_laser';
    this.currentOrbSprite.setTexture(tex).setDisplaySize(DIAM - 2, DIAM - 2);
    this.nextOrbSprite.setTexture(`orb_c${this.nextColor}`).setDisplaySize(28, 28);
  }

  // ==========================================================
  // Aiming, Trajectory Preview & Firing
  // ==========================================================
  private updateAimFromPoint(px: number, py: number) {
    const dx = px - LAUNCHER_X;
    const dy = py - LAUNCHER_Y;
    let angle = Math.atan2(dy, dx);
    // Clamp upward cone so shots never travel sideways forever or downward
    const minAngle = -Math.PI + 0.16;
    const maxAngle = -0.16;
    if (angle > 0) {
      angle = dx < 0 ? minAngle : maxAngle;
    } else {
      angle = Phaser.Math.Clamp(angle, minAngle, maxAngle);
    }
    this.aimAngle = angle;
  }

  private getLateralGravityAccel(): number {
    if (this.gravity === 'left') return -360;
    if (this.gravity === 'right') return 360;
    return 0;
  }

  private drawAimPreview() {
    this.aimGraphic.clear();
    if (this.isPaused || this.gameEnded || this.projectiles.length > 0) return;

    const powerColor =
      this.activePowerUp === 'plasma_laser'
        ? 0x7de2ff
        : this.activePowerUp === 'cosmic_bomb'
          ? 0xf08846
          : this.activePowerUp === 'black_hole'
            ? 0x9b72f2
            : this.activePowerUp === 'rainbow_orb'
              ? 0xf5d68a
              : Phaser.Display.Color.HexStringToColor(this.world.bubblePalette[this.currentColor]).color;

    const maxSteps = this.settings.extendedAim || this.activePowerUp === 'plasma_laser' ? 115 : 68;
    const dt = 0.012;
    let x = LAUNCHER_X;
    let y = LAUNCHER_Y;
    let vx = Math.cos(this.aimAngle) * SHOT_SPEED;
    let vy = Math.sin(this.aimAngle) * SHOT_SPEED;
    const ax = this.activePowerUp === 'plasma_laser' ? 0 : this.getLateralGravityAccel();
    let portalUsed = false;

    for (let i = 0; i < maxSteps; i++) {
      vx += ax * dt;
      x += vx * dt;
      y += vy * dt;

      if (this.activePowerUp !== 'plasma_laser') {
        if (x < WALL_LEFT + RADIUS) {
          x = WALL_LEFT + RADIUS;
          vx = Math.abs(vx);
        } else if (x > WALL_RIGHT - RADIUS) {
          x = WALL_RIGHT - RADIUS;
          vx = -Math.abs(vx);
        }

        // Portal jump preview
        if (!portalUsed) {
          for (const portal of this.level.portals) {
            const pa = this.portalToWorld(portal.a);
            const pb = this.portalToWorld(portal.b);
            if (Math.hypot(x - pa.x, y - pa.y) < 30) {
              x = pb.x;
              y = pb.y;
              portalUsed = true;
              break;
            } else if (Math.hypot(x - pb.x, y - pb.y) < 30) {
              x = pa.x;
              y = pa.y;
              portalUsed = true;
              break;
            }
          }
        }

        // Stop on ceiling or bubble collision
        if (y <= this.ceilY + RADIUS) break;
        let hit = false;
        this.grid.forEach((b) => {
          if (!hit && Math.hypot(x - b.x, y - b.y) < DIAM - 5) hit = true;
        });
        if (hit) break;
      } else {
        if (x < WALL_LEFT || x > WALL_RIGHT || y < 86) break;
      }

      if (i % 2 === 0) {
        const alpha = 0.85 * (1 - i / maxSteps);
        this.aimGraphic.fillStyle(powerColor, Math.max(0.14, alpha));
        this.aimGraphic.fillCircle(x, y, this.activePowerUp === 'plasma_laser' ? 4.5 : 3.8);
      }
    }
  }

  private portalToWorld(p: { x: number; y: number }): { x: number; y: number } {
    return {
      x: WALL_LEFT + (WALL_RIGHT - WALL_LEFT) * p.x,
      y: 120 + (DANGER_Y - 140) * p.y,
    };
  }

  private fireShot() {
    if (this.projectiles.length > 0 || this.isResolving || this.gameEnded) return;

    const chosenPower = this.activePowerUp;
    if (chosenPower) {
      if (!this.callbacks.onPowerUpConsume(chosenPower)) {
        this.activePowerUp = null;
        this.syncLauncherSprites();
        return;
      }
      this.powerUpsUsed++;
      this.activePowerUp = null;
    }

    this.shotsFired++;

    // Plasma laser fires instantly along the aim ray!
    if (chosenPower === 'plasma_laser') {
      this.firePlasmaLaser();
      this.consumeMove();
      this.syncLauncherSprites();
      this.emitHud();
      return;
    }

    // Splitter fires 3 orbs in a spread fan
    if (chosenPower === 'bubble_splitter') {
      audioEngine.playReaction('splitter');
      const angles = [this.aimAngle - 0.19, this.aimAngle, this.aimAngle + 0.19];
      angles.forEach((ang, idx) => {
        this.spawnProjectile(ang, this.currentColor, null, this.evolutionTier, idx !== 1);
      });
      this.consumeMove();
      this.advanceColors();
      this.emitHud();
      return;
    }

    audioEngine.playShoot();
    this.spawnProjectile(this.aimAngle, this.currentColor, chosenPower, this.evolutionTier, false);
    this.consumeMove();
    this.advanceColors();
    this.emitHud();
  }

  private spawnProjectile(
    angle: number,
    color: BubbleColorId,
    powerUp: PowerUpId | null,
    evolution: EvolutionTier,
    isMicro: boolean
  ) {
    let tex = `orb_c${color}`;
    if (powerUp === 'rainbow_orb') tex = 'orb_rainbow';
    else if (powerUp === 'cosmic_bomb') tex = 'orb_bomb';
    else if (powerUp === 'black_hole') tex = 'orb_blackhole';
    const size = isMicro ? DIAM * 0.72 : DIAM - 1;
    const sprite = this.add.image(LAUNCHER_X, LAUNCHER_Y, tex).setDisplaySize(size, size).setDepth(16);

    this.projectiles.push({
      sprite,
      x: LAUNCHER_X,
      y: LAUNCHER_Y,
      vx: Math.cos(angle) * SHOT_SPEED,
      vy: Math.sin(angle) * SHOT_SPEED,
      color,
      powerUp,
      evolution,
      bounces: 0,
      portalCooldown: 0,
      isMicro,
      trailTimer: 0,
    });
  }

  private firePlasmaLaser() {
    audioEngine.playReaction('laser');
    const dx = Math.cos(this.aimAngle);
    const dy = Math.sin(this.aimAngle);
    let endX = LAUNCHER_X + dx * 900;
    let endY = LAUNCHER_Y + dy * 900;

    // Intersect bounds
    for (let d = 10; d < 920; d += 8) {
      const lx = LAUNCHER_X + dx * d;
      const ly = LAUNCHER_Y + dy * d;
      if (lx <= WALL_LEFT || lx >= WALL_RIGHT || ly <= 84) {
        endX = lx;
        endY = ly;
        break;
      }
    }

    this.beamEffects.push({
      x1: LAUNCHER_X,
      y1: LAUNCHER_Y,
      x2: endX,
      y2: endY,
      color: 0x7de2ff,
      life: 0,
      maxLife: 0.42,
    });
    this.triggerScreenShake(0.01, 200);

    // Hit all bubbles intersecting segment
    const hits: GridBubble[] = [];
    const segLenSq = (endX - LAUNCHER_X) ** 2 + (endY - LAUNCHER_Y) ** 2;
    this.grid.forEach((b) => {
      const t = Math.max(0, Math.min(1, ((b.x - LAUNCHER_X) * (endX - LAUNCHER_X) + (b.y - LAUNCHER_Y) * (endY - LAUNCHER_Y)) / segLenSq));
      const px = LAUNCHER_X + t * (endX - LAUNCHER_X);
      const py = LAUNCHER_Y + t * (endY - LAUNCHER_Y);
      if (Math.hypot(b.x - px, b.y - py) < RADIUS + 12) {
        hits.push(b);
      }
    });

    hits.forEach((b) => this.popSingleBubble(b, true));
    // Hit boss if ray passes near it
    if (this.level.boss && this.bossContainer) {
      const bx = this.bossContainer.x;
      const by = this.bossContainer.y;
      const t = Math.max(0, Math.min(1, ((bx - LAUNCHER_X) * (endX - LAUNCHER_X) + (by - LAUNCHER_Y) * (endY - LAUNCHER_Y)) / segLenSq));
      if (Math.hypot(bx - (LAUNCHER_X + t * (endX - LAUNCHER_X)), by - (LAUNCHER_Y + t * (endY - LAUNCHER_Y))) < 58) {
        this.damageBoss(4);
      }
    }

    if (hits.length > 0) {
      this.dropFloatingClusters();
      this.incrementCombo(true);
    }
    this.checkEndState();
  }

  private consumeMove() {
    if (this.level.moves > 0) {
      this.movesLeft = Math.max(0, this.movesLeft - 1);
    }
    if (this.level.descentShotsInterval > 0 && this.freezeTimeLeftSec <= 0) {
      this.shotsSinceDescent++;
    }
  }

  // ==========================================================
  // Main loop
  // ==========================================================
  public update(_time: number, deltaMs: number) {
    const dt = Math.min(0.033, deltaMs / 1000);
    this.timeAccum += dt;

    this.drawLivingEnvironment(dt);
    this.drawPortals();
    this.drawDangerLine();
    this.updateEffects(dt);
    this.updateParticles(dt);

    if (this.isPaused) return;

    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) {
        this.hintText = null;
      }
    }

    if (this.freezeTimeLeftSec > 0) {
      this.freezeTimeLeftSec = Math.max(0, this.freezeTimeLeftSec - dt);
    }

    // Time challenge countdown
    if (!this.gameEnded && this.level.timeLimitSec > 0 && this.freezeTimeLeftSec <= 0) {
      this.timeLeftSec = Math.max(0, this.timeLeftSec - dt);
      if (this.timeLeftSec <= 0) {
        this.finishLevel(false);
        return;
      }
    }

    // Boss animation & periodic attack
    if (this.level.boss && this.bossContainer && !this.bossDefeated && !this.gameEnded) {
      this.bossSpin += dt * 1.15;
      this.bossContainer.y = this.ceilY + 56 + Math.sin(this.timeAccum * 2.1) * 5;
      if (this.bossHitFlash > 0) this.bossHitFlash = Math.max(0, this.bossHitFlash - dt);
      if (this.freezeTimeLeftSec <= 0) {
        this.bossAttackTimer += deltaMs;
        if (this.bossAttackTimer >= this.level.boss.attackIntervalMs) {
          this.bossAttackTimer = 0;
          this.triggerBossAttack();
        }
      }
      this.redrawBoss();
    }

    // Gentle living wobble on special bubbles
    this.grid.forEach((b) => {
      if (b.kind !== 'normal') {
        const s = 1 + Math.sin(this.timeAccum * 4 + b.bobPhase) * 0.04;
        b.sprite.setDisplaySize((DIAM - 1) * s, (DIAM - 1) * s);
      }
    });

    // Update launcher glow
    this.launcherGlow.clear();
    if (this.shieldActive) {
      this.launcherGlow.lineStyle(3, 0x6caef5, 0.72 + Math.sin(this.timeAccum * 5) * 0.2);
      this.launcherGlow.strokeCircle(LAUNCHER_X, LAUNCHER_Y, 54);
    }
    if (this.evolutionTier > 0) {
      const evoColors = [0xffffff, 0x5cc9f5, 0xf0bc5e, 0xffe89e];
      this.launcherGlow.lineStyle(2.5, evoColors[this.evolutionTier], 0.8);
      this.launcherGlow.strokeCircle(LAUNCHER_X, LAUNCHER_Y, 29 + Math.sin(this.timeAccum * 6) * 2.5);
    }

    this.drawAimPreview();
    this.updateProjectiles(dt);
    this.updateFallingBubbles(dt);

    // Emit HUD at ~10Hz
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private drawLivingEnvironment(dt: number) {
    const energy = this.getWorldEnergy();
    this.livingLayer.clear();

    const accent = Phaser.Display.Color.HexStringToColor(this.world.accentHex).color;
    const secondary = Phaser.Display.Color.HexStringToColor(this.world.secondaryHex).color;

    // Subtle rising constellation light arcs as world restores energy
    if (energy > 0.08) {
      this.livingLayer.lineStyle(1.4, accent, Math.min(0.28, energy * 0.25));
      for (let i = 0; i < 4; i++) {
        const yBase = BOARD_H - 120 - i * 165;
        this.livingLayer.beginPath();
        for (let x = WALL_LEFT; x <= WALL_RIGHT; x += 28) {
          const wy = yBase + Math.sin(x * 0.015 + this.timeAccum * (0.6 + i * 0.15)) * (12 + energy * 14);
          if (x === WALL_LEFT) this.livingLayer.moveTo(x, wy);
          else this.livingLayer.lineTo(x, wy);
        }
        this.livingLayer.strokePath();
      }
    }

    // Soft glowing horizon bloom reacting to energy restored
    this.livingLayer.fillStyle(secondary, 0.04 + energy * 0.09);
    this.livingLayer.fillCircle(BOARD_W / 2, 160, 140 + energy * 160);

    // Freeze overlay tint
    if (this.freezeTimeLeftSec > 0) {
      this.livingLayer.fillStyle(0x7ce0e8, 0.06);
      this.livingLayer.fillRect(WALL_LEFT, 82, WALL_RIGHT - WALL_LEFT, BOARD_H - 96);
    }

    // Ambient motes respond to gravity direction & brighten with world energy!
    const gDir = this.gravity;
    for (const m of this.ambientMotes) {
      const spd = m.speed * (1 + energy * 0.65);
      if (gDir === 'down') m.y += spd * dt;
      else if (gDir === 'up') m.y -= spd * dt;
      else if (gDir === 'left') m.x -= spd * dt;
      else m.x += spd * dt;

      m.x += Math.sin(this.timeAccum * 1.1 + m.phase) * m.drift * dt;

      if (m.y > BOARD_H + 10) m.y = -10;
      if (m.y < -10) m.y = BOARD_H + 10;
      if (m.x > BOARD_W + 10) m.x = -10;
      if (m.x < -10) m.x = BOARD_W + 10;

      m.sprite.setPosition(m.x, m.y);
      m.sprite.setAlpha(Math.min(0.85, m.baseAlpha + energy * 0.32));
      m.sprite.setScale(m.baseScale * (1 + energy * 0.45));
    }
  }

  private drawPortals() {
    this.portalGraphic.clear();
    for (const p of this.level.portals) {
      const col = Phaser.Display.Color.HexStringToColor(p.color).color;
      const pa = this.portalToWorld(p.a);
      const pb = this.portalToWorld(p.b);

      // Subtle dashed resonance arc linking paired portals
      this.portalGraphic.lineStyle(1, col, 0.22);
      this.portalGraphic.strokeLineShape(new Phaser.Geom.Line(pa.x, pa.y, pb.x, pb.y));

      [pa, pb].forEach((pt, idx) => {
        const pulse = Math.sin(this.timeAccum * 4 + idx * Math.PI) * 3;
        this.portalGraphic.fillStyle(0x060a18, 0.72);
        this.portalGraphic.fillCircle(pt.x, pt.y, 24);
        this.portalGraphic.lineStyle(3, col, 0.9);
        this.portalGraphic.strokeCircle(pt.x, pt.y, 24 + pulse * 0.5);
        this.portalGraphic.lineStyle(1.6, 0xffffff, 0.65);
        this.portalGraphic.beginPath();
        this.portalGraphic.arc(pt.x, pt.y, 16, this.timeAccum * 3.5, this.timeAccum * 3.5 + Math.PI * 1.35);
        this.portalGraphic.strokePath();
      });
    }
  }

  private drawDangerLine() {
    this.dangerLineGraphic.clear();
    let maxRowY = 0;
    this.grid.forEach((b) => {
      if (b.y > maxRowY) maxRowY = b.y;
    });
    const dangerAlpha = maxRowY > DANGER_Y - 120 ? 0.55 + Math.sin(this.timeAccum * 7) * 0.25 : 0.16;
    const col = maxRowY > DANGER_Y - 120 ? 0xe05a6d : 0xe8b85b;
    this.dangerLineGraphic.lineStyle(1.5, col, dangerAlpha);
    for (let x = WALL_LEFT + 8; x < WALL_RIGHT - 8; x += 22) {
      this.dangerLineGraphic.strokeLineShape(new Phaser.Geom.Line(x, DANGER_Y, x + 11, DANGER_Y));
    }
  }

  private updateProjectiles(dt: number) {
    const ax = this.getLateralGravityAccel();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.vx += ax * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.portalCooldown > 0) p.portalCooldown -= dt;

      // Trail emission
      p.trailTimer += dt;
      if (p.trailTimer > 0.018) {
        p.trailTimer = 0;
        const cHex = Phaser.Display.Color.HexStringToColor(this.world.bubblePalette[p.color]).color;
        this.spawnTrailDot(p.x, p.y, cHex);
      }

      // Wall bounce
      if (p.x < WALL_LEFT + RADIUS) {
        p.x = WALL_LEFT + RADIUS;
        p.vx = Math.abs(p.vx);
        p.bounces++;
        audioEngine.playBounce();
      } else if (p.x > WALL_RIGHT - RADIUS) {
        p.x = WALL_RIGHT - RADIUS;
        p.vx = -Math.abs(p.vx);
        p.bounces++;
        audioEngine.playBounce();
      }

      // Portal teleport
      if (p.portalCooldown <= 0) {
        for (const portal of this.level.portals) {
          const pa = this.portalToWorld(portal.a);
          const pb = this.portalToWorld(portal.b);
          const pCol = Phaser.Display.Color.HexStringToColor(portal.color).color;
          if (Math.hypot(p.x - pa.x, p.y - pa.y) < 30) {
            this.spawnBurst(pa.x, pa.y, pCol, 12, 160);
            p.x = pb.x;
            p.y = pb.y;
            p.portalCooldown = 0.25;
            this.spawnBurst(pb.x, pb.y, pCol, 14, 180);
            audioEngine.playPortal();
            break;
          } else if (Math.hypot(p.x - pb.x, p.y - pb.y) < 30) {
            this.spawnBurst(pb.x, pb.y, pCol, 12, 160);
            p.x = pa.x;
            p.y = pa.y;
            p.portalCooldown = 0.25;
            this.spawnBurst(pa.x, pa.y, pCol, 14, 180);
            audioEngine.playPortal();
            break;
          }
        }
      }

      // Check direct boss core hit
      if (this.level.boss && this.bossContainer && !this.bossDefeated) {
        const distBoss = Math.hypot(p.x - this.bossContainer.x, p.y - this.bossContainer.y);
        if (distBoss < 50) {
          const dmg = p.powerUp === 'cosmic_bomb' || p.powerUp === 'black_hole' ? 4 : p.evolution >= 2 ? 2 : 1;
          this.damageBoss(dmg);
          if (p.powerUp === 'cosmic_bomb') this.detonateRadius(p.x, p.y, DIAM * 2.3, 'nova');
          p.sprite.destroy();
          this.projectiles.splice(i, 1);
          this.checkEndState();
          continue;
        }
      }

      // Check collision with ceiling or existing bubbles
      let collided = p.y <= this.ceilY + RADIUS;
      let hitBubble: GridBubble | null = null;
      if (!collided) {
        this.grid.forEach((b) => {
          if (!collided && Math.hypot(p.x - b.x, p.y - b.y) < DIAM - 6) {
            collided = true;
            hitBubble = b;
          }
        });
      }

      p.sprite.setPosition(p.x, p.y);

      if (collided) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
        this.handleShotImpact(p, hitBubble);
      } else if (p.y > BOARD_H + 50 || p.y < 0) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private handleShotImpact(proj: ActiveProjectile, hitBubble: GridBubble | null) {
    // Power-up direct effects
    if (proj.powerUp === 'cosmic_bomb') {
      audioEngine.playReaction('nova');
      this.detonateRadius(proj.x, proj.y, DIAM * 2.45, 'nova');
      this.dropFloatingClusters();
      this.incrementCombo(true);
      this.afterShotResolved();
      return;
    }

    if (proj.powerUp === 'black_hole') {
      audioEngine.playReaction('black_hole');
      this.vortexEffects.push({ x: proj.x, y: proj.y, life: 0, maxLife: 0.72 });
      this.detonateRadius(proj.x, proj.y, DIAM * 2.9, 'black_hole');
      this.dropFloatingClusters();
      this.incrementCombo(true);
      this.afterShotResolved();
      return;
    }

    // Damage hit barrier directly if tapped
    if (hitBubble && hitBubble.kind === 'barrier') {
      hitBubble.hp--;
      this.spawnBurst(hitBubble.x, hitBubble.y, 0x94a3b8, 8, 120);
      if (hitBubble.hp <= 0) {
        this.popSingleBubble(hitBubble, true);
      } else if (hitBubble.badge) {
        hitBubble.badge.setText('I');
      }
    }

    // Snap orb into closest empty cell
    const slot = this.findClosestEmptyCell(proj.x, proj.y);
    const placed = this.placeBubble(slot.row, slot.col, proj.color, 'normal', 1);
    audioEngine.playSnap();

    // Evolution Tier 3 Celestial triggers wide nova blast!
    if (proj.evolution >= 3 && !proj.isMicro) {
      this.detonateRadius(placed.x, placed.y, DIAM * 2.1, 'nova');
      this.evolutionTier = 0;
      this.evolutionCharge = 0;
      this.dropFloatingClusters();
      this.incrementCombo(true);
      this.showFloatingText(placed.x, placed.y - 26, 'CELESTIAL BLAST!', '#FFE89E', 22);
      this.afterShotResolved();
      return;
    }

    // Match detection (Rainbow checks every adjacent color!)
    let matched: GridBubble[] = [];
    if (proj.powerUp === 'rainbow_orb') {
      const seen = new Set<string>([this.cellKey(placed.row, placed.col)]);
      matched.push(placed);
      const adjColors = new Set<BubbleColorId>();
      this.getNeighbors(placed.row, placed.col).forEach((n) => {
        const nb = this.grid.get(this.cellKey(n.row, n.col));
        if (nb && nb.kind !== 'barrier') adjColors.add(nb.color);
      });
      adjColors.forEach((col) => {
        const group = this.findColorCluster(placed.row, placed.col, col);
        if (group.length >= 2) {
          group.forEach((g) => {
            const k = this.cellKey(g.row, g.col);
            if (!seen.has(k)) {
              seen.add(k);
              matched.push(g);
            }
          });
        }
      });
    } else {
      matched = this.findColorCluster(placed.row, placed.col, proj.color);
    }

    if (matched.length >= 3 || (proj.powerUp === 'rainbow_orb' && matched.length >= 2)) {
      const evoBonus = proj.evolution === 1 ? 1.25 : proj.evolution === 2 ? 1.5 : 1;
      // Trigger evolution Tier 2 mini-nova!
      const triggerMiniNova = proj.evolution === 2 && !proj.isMicro;

      matched.forEach((b) => this.popSingleBubble(b, false, evoBonus));
      if (triggerMiniNova) {
        this.detonateRadius(placed.x, placed.y, DIAM * 1.45, 'nova');
      }

      // Check adjacent barriers / crystals / stars / creatures
      const adj = this.collectAdjacentSpecials(matched);
      adj.forEach((sb) => this.triggerAdjacentSpecial(sb));

      // Connected component floating cluster drop!
      const dropped = this.dropFloatingClusters();
      this.incrementCombo(true);
      audioEngine.playPop(this.combo, matched.length);
      if (dropped > 0) {
        audioEngine.playDrop(dropped);
        this.showFloatingText(placed.x, placed.y - 44, `+${dropped} DROP!`, '#7CE8D8', 18);
      }

      // Boss shield damage when matching near top or chaining big combos
      if (this.level.boss && !this.bossDefeated && (matched.length >= 4 || this.combo >= 2)) {
        this.damageBoss(matched.length >= 5 ? 2 : 1);
      }

      if (this.level.mode === 'time') {
        this.timeLeftSec = Math.min(120, this.timeLeftSec + (this.combo >= 3 ? 3 : 1));
      }

      const pts = Math.round(matched.length * 100 * (1 + this.combo * 0.35) * evoBonus);
      this.showFloatingText(placed.x, placed.y - 18, `+${pts}${this.combo >= 2 ? `  ${this.combo}×` : ''}`, '#FFE8A3', this.combo >= 3 ? 22 : 17);
    } else {
      // Missed match
      if (!proj.isMicro) {
        if (this.shieldActive) {
          this.shieldActive = false;
          this.showFloatingText(LAUNCHER_X, LAUNCHER_Y - 60, 'SHIELD PROTECTED COMBO', '#6CAEF5', 16);
        } else {
          this.incrementCombo(false);
        }
      }
    }

    this.afterShotResolved();
  }

  private afterShotResolved() {
    // Only process row descent & end checks once all projectiles finish
    if (this.projectiles.length > 0) return;

    // Endless wave refill if board gets sparse
    if (this.level.mode === 'endless' && this.grid.size <= 14) {
      this.waveNumber++;
      this.endlessScoreTarget = Math.max(this.endlessScoreTarget + 4000, this.score + 3500);
      this.pushNewRowFromTop();
      this.pushNewRowFromTop();
      this.showFloatingText(BOARD_W / 2, 260, `WAVE ${this.waveNumber}`, this.world.accentHex, 26);
    }

    // Periodic descent
    if (
      this.level.descentShotsInterval > 0 &&
      this.shotsSinceDescent >= this.level.descentShotsInterval &&
      this.freezeTimeLeftSec <= 0
    ) {
      this.shotsSinceDescent = 0;
      if (this.shieldActive) {
        this.shieldActive = false;
        this.showFloatingText(BOARD_W / 2, 200, 'SHIELD BLOCKED DROP', '#6CAEF5', 20);
      } else {
        this.pushNewRowFromTop();
      }
    }

    this.checkEndState();
  }

  private incrementCombo(hit: boolean) {
    if (hit) {
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      // Charge Bubble Evolution
      this.evolutionCharge = Math.min(1, this.evolutionCharge + 0.34);
      if (this.evolutionCharge >= 1 && this.evolutionTier < 3) {
        this.evolutionTier = (this.evolutionTier + 1) as EvolutionTier;
        this.evolutionCharge = this.evolutionTier === 3 ? 1 : 0;
        const labels = ['', 'CHARGED ORB', 'NOVA ORB', 'CELESTIAL ORB!'];
        this.showFloatingText(LAUNCHER_X, LAUNCHER_Y - 58, labels[this.evolutionTier], '#FFE89E', 18);
      }
    } else {
      this.combo = 0;
      this.evolutionCharge = Math.max(0, this.evolutionCharge - 0.18);
      if (this.evolutionCharge === 0 && this.evolutionTier > 0) {
        this.evolutionTier = (this.evolutionTier - 1) as EvolutionTier;
      }
    }
  }

  private findColorCluster(startRow: number, startCol: number, targetColor: BubbleColorId): GridBubble[] {
    const startKey = this.cellKey(startRow, startCol);
    const start = this.grid.get(startKey);
    if (!start) return [];

    const visited = new Set<string>([startKey]);
    const queue: GridBubble[] = [start];
    const result: GridBubble[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      result.push(curr);
      for (const n of this.getNeighbors(curr.row, curr.col)) {
        const nk = this.cellKey(n.row, n.col);
        if (visited.has(nk)) continue;
        const nb = this.grid.get(nk);
        if (!nb || nb.kind === 'barrier') continue;
        if (nb.color === targetColor) {
          visited.add(nk);
          queue.push(nb);
        }
      }
    }

    return result;
  }

  private collectAdjacentSpecials(group: GridBubble[]): GridBubble[] {
    const set = new Set<GridBubble>();
    for (const b of group) {
      for (const n of this.getNeighbors(b.row, b.col)) {
        const nb = this.grid.get(this.cellKey(n.row, n.col));
        if (nb && nb.kind !== 'normal' && !group.includes(nb)) {
          set.add(nb);
        }
      }
    }
    return Array.from(set);
  }

  private triggerAdjacentSpecial(b: GridBubble) {
    if (!this.grid.has(this.cellKey(b.row, b.col))) return;
    if (b.kind === 'barrier') {
      b.hp--;
      this.spawnBurst(b.x, b.y, 0x94a3b8, 8, 120);
      if (b.hp <= 0) this.popSingleBubble(b, true);
      else b.badge?.setText('I');
    } else if (b.kind === 'crystal' || b.kind === 'star' || b.kind === 'creature') {
      this.popSingleBubble(b, true);
    }
  }

  private popSingleBubble(b: GridBubble, ignoreReaction = false, mult = 1) {
    if (!this.grid.has(this.cellKey(b.row, b.col))) return;
    const { x, y, color, kind } = b;
    this.removeBubbleObj(b);

    const colorHex = Phaser.Display.Color.HexStringToColor(this.world.bubblePalette[color]).color;
    this.spawnBurst(x, y, kind === 'nova' ? 0xf5c76b : kind === 'frost' ? 0x84e3ff : colorHex, 13, 210);
    this.spawnRing(x, y, 42, colorHex, 0.28);

    this.bubblesPopped++;
    this.score += Math.round((100 + this.combo * 28) * mult);

    if (kind === 'creature') {
      this.creaturesRescued++;
      audioEngine.playObjective();
      this.showFloatingText(x, y - 10, 'SPRITE RESCUED!', '#FFF5D6', 18);
    } else if (kind === 'crystal') {
      this.crystalsActivated++;
      audioEngine.playObjective();
      this.showFloatingText(x, y - 10, 'CRYSTAL LIT!', '#5ED3C6', 18);
    } else if (kind === 'star') {
      this.starsCollected++;
      audioEngine.playObjective();
      this.showFloatingText(x, y - 10, 'STAR RELIC!', '#FFE17D', 18);
    } else if (kind === 'barrier') {
      this.barriersBroken++;
      this.showFloatingText(x, y - 10, 'BARRIER SHATTERED', '#CBD5E1', 16);
    }

    if (!ignoreReaction) {
      if (kind === 'nova') {
        audioEngine.playReaction('nova');
        this.detonateRadius(x, y, DIAM * 2.1, 'nova');
      } else if (kind === 'frost') {
        audioEngine.playReaction('frost');
        this.detonateRadius(x, y, DIAM * 1.4, 'frost');
      } else if (kind === 'splitter') {
        audioEngine.playReaction('splitter');
        for (let k = 0; k < 3; k++) {
          const ang = -Math.PI * 0.75 + k * (Math.PI * 0.25);
          this.spawnProjectile(ang, color, null, 0, true);
        }
      }
    }
  }

  private detonateRadius(cx: number, cy: number, radius: number, kind: 'nova' | 'frost' | 'black_hole') {
    const col = kind === 'frost' ? 0x84e3ff : kind === 'black_hole' ? 0x9b72f2 : 0xf5c76b;
    this.spawnRing(cx, cy, radius, col, 0.45);
    this.triggerScreenShake(kind === 'frost' ? 0.004 : 0.009, 190);

    const victims: GridBubble[] = [];
    this.grid.forEach((b) => {
      if (Math.hypot(b.x - cx, b.y - cy) <= radius) victims.push(b);
    });
    victims.forEach((v) => this.popSingleBubble(v, true, kind === 'black_hole' ? 1.5 : 1.25));

    if (this.level.boss && this.bossContainer && !this.bossDefeated) {
      if (Math.hypot(this.bossContainer.x - cx, this.bossContainer.y - cy) <= radius + 48) {
        this.damageBoss(kind === 'black_hole' ? 3 : 2);
      }
    }
  }

  private dropFloatingClusters(): number {
    // BFS from row 0 (top anchored)
    const anchored = new Set<string>();
    const queue: GridBubble[] = [];

    this.grid.forEach((b) => {
      if (b.row === 0) {
        anchored.add(this.cellKey(b.row, b.col));
        queue.push(b);
      }
    });

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const n of this.getNeighbors(curr.row, curr.col)) {
        const nk = this.cellKey(n.row, n.col);
        if (anchored.has(nk)) continue;
        const nb = this.grid.get(nk);
        if (nb) {
          anchored.add(nk);
          queue.push(nb);
        }
      }
    }

    const detached: GridBubble[] = [];
    this.grid.forEach((b, key) => {
      if (!anchored.has(key)) detached.push(b);
    });

    detached.forEach((b) => {
      const { x, y, color, kind } = b;
      const texKey = kind === 'barrier' ? 'orb_barrier' : `orb_c${color}`;
      this.removeBubbleObj(b);

      if (kind === 'creature') this.creaturesRescued++;
      if (kind === 'crystal') this.crystalsActivated++;
      if (kind === 'star') this.starsCollected++;
      if (kind === 'barrier') this.barriersBroken++;
      this.bubblesPopped++;
      this.score += 180 + this.combo * 30;

      const fallSprite = this.add.image(x, y, texKey).setDisplaySize(DIAM - 2, DIAM - 2).setDepth(18);
      this.fallingBubbles.push({
        sprite: fallSprite,
        x,
        y,
        vx: (Math.random() - 0.5) * 160,
        vy: this.gravity === 'up' ? -240 : -110 - Math.random() * 80,
        rotSpeed: (Math.random() - 0.5) * 6,
        life: 0,
      });
    });

    return detached.length;
  }

  private pushNewRowFromTop() {
    // Shift all existing rows down by 1
    this.ceilingOffsetRows = (this.ceilingOffsetRows + 1) % 2;
    const existing = Array.from(this.grid.values()).sort((a, b) => b.row - a.row);
    this.grid.clear();
    for (const b of existing) {
      b.row += 1;
      const pos = this.gridToWorld(b.row, b.col);
      b.x = pos.x;
      b.y = pos.y;
      b.sprite.setPosition(pos.x, pos.y);
      b.badge?.setPosition(pos.x, pos.y);
      this.drawBubbleHalo(b);
      this.grid.set(this.cellKey(b.row, b.col), b);
    }

    // Add fresh row at row 0
    const cols = this.maxColsForRow(0);
    for (let c = 0; c < cols; c++) {
      const col = Math.floor(Math.random() * this.level.colorCount) as BubbleColorId;
      const r = Math.random();
      const kind: BubbleKind = r < 0.08 ? 'nova' : r < 0.14 ? 'frost' : 'normal';
      this.placeBubble(0, c, col, kind, 1);
    }
    this.repositionAllGridBubbles(true);
    this.triggerScreenShake(0.005, 160);
  }

  private damageBoss(amount: number) {
    if (!this.level.boss || this.bossDefeated) return;
    this.bossHitFlash = 0.25;
    audioEngine.playBossHit();
    this.triggerScreenShake(0.008, 170);

    if (this.bossShields > 0) {
      const broken = Math.min(this.bossShields, amount);
      this.bossShields -= broken;
      this.score += broken * 250;
      if (this.bossContainer) {
        this.spawnBurst(this.bossContainer.x, this.bossContainer.y, this.level.boss.accentHex, 18, 250);
        this.showFloatingText(
          this.bossContainer.x,
          this.bossContainer.y + 42,
          this.bossShields === 0 ? 'SHIELDS SHATTERED!' : `SHIELD -${broken}`,
          '#FFE89E',
          20
        );
      }
      return;
    }

    this.bossHp = Math.max(0, this.bossHp - amount);
    this.score += amount * 420;
    if (this.bossContainer) {
      this.spawnBurst(this.bossContainer.x, this.bossContainer.y, this.level.boss.colorHex, 24, 280);
      this.showFloatingText(this.bossContainer.x, this.bossContainer.y + 44, `-${amount} HP`, '#FF9BB0', 22);
    }

    if (this.bossHp <= 0) {
      this.bossDefeated = true;
      if (this.bossContainer) {
        this.spawnRing(this.bossContainer.x, this.bossContainer.y, 260, 0xf5d68a, 0.75);
        this.spawnBurst(this.bossContainer.x, this.bossContainer.y, 0xffe89e, 45, 360);
        this.bossContainer.setVisible(false);
      }
      // Clear remaining grid as cinematic victory burst
      Array.from(this.grid.values()).forEach((b) => this.popSingleBubble(b, true));
      this.checkEndState();
    }
  }

  private triggerBossAttack() {
    if (!this.level.boss || this.bossDefeated || this.gameEnded) return;
    if (this.shieldActive) {
      this.shieldActive = false;
      this.showFloatingText(BOARD_W / 2, 240, 'SHIELD ABSORBED PULSE', '#6CAEF5', 20);
      return;
    }
    audioEngine.playBossAttack();
    this.triggerScreenShake(0.01, 280);
    if (this.bossContainer) {
      this.spawnRing(this.bossContainer.x, this.bossContainer.y, 180, 0xe05a6d, 0.55);
    }
    // Restore 2 shields if fully cracked and spawn 3 reinforcement orbs
    if (this.bossShields === 0) {
      this.bossShields = Math.min(this.bossMaxShields, 3);
      this.showFloatingText(BOARD_W / 2, 240, 'BOSS RESTORED SHIELDS', '#FF9BB0', 18);
    } else {
      this.pushNewRowFromTop();
      this.showFloatingText(BOARD_W / 2, 240, 'GUARDIAN PULSE!', '#FF9BB0', 20);
    }
    this.checkEndState();
  }

  private updateFallingBubbles(dt: number) {
    const g = this.gravity === 'up' ? -780 : 920;
    for (let i = this.fallingBubbles.length - 1; i >= 0; i--) {
      const f = this.fallingBubbles[i];
      f.life += dt;
      f.vy += g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.sprite.setPosition(f.x, f.y).setRotation(f.sprite.rotation + f.rotSpeed * dt);
      f.sprite.setAlpha(Math.max(0, 1 - f.life / 1.25));
      if (f.life > 1.25 || f.y > BOARD_H + 60 || f.y < -60) {
        f.sprite.destroy();
        this.fallingBubbles.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particlePool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy += 420 * p.gravityScale * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.sprite.setPosition(p.x, p.y);
      p.sprite.setScale(Phaser.Math.Linear(p.scaleStart, p.scaleEnd, t));
      p.sprite.setAlpha(1 - t);
    }
  }

  private updateEffects(dt: number) {
    this.fxGraphic.clear();

    for (let i = this.beamEffects.length - 1; i >= 0; i--) {
      const bm = this.beamEffects[i];
      bm.life += dt;
      if (bm.life >= bm.maxLife) {
        this.beamEffects.splice(i, 1);
        continue;
      }
      const alpha = 1 - bm.life / bm.maxLife;
      this.fxGraphic.lineStyle(20 * alpha, bm.color, alpha * 0.45);
      this.fxGraphic.strokeLineShape(new Phaser.Geom.Line(bm.x1, bm.y1, bm.x2, bm.y2));
      this.fxGraphic.lineStyle(6 * alpha, 0xffffff, alpha);
      this.fxGraphic.strokeLineShape(new Phaser.Geom.Line(bm.x1, bm.y1, bm.x2, bm.y2));
    }

    for (let i = this.ringEffects.length - 1; i >= 0; i--) {
      const rg = this.ringEffects[i];
      rg.life += dt;
      if (rg.life >= rg.maxLife) {
        this.ringEffects.splice(i, 1);
        continue;
      }
      const t = rg.life / rg.maxLife;
      const r = Phaser.Math.Linear(12, rg.maxR, t);
      this.fxGraphic.lineStyle(4 * (1 - t), rg.color, (1 - t) * 0.9);
      this.fxGraphic.strokeCircle(rg.x, rg.y, r);
    }

    for (let i = this.vortexEffects.length - 1; i >= 0; i--) {
      const v = this.vortexEffects[i];
      v.life += dt;
      if (v.life >= v.maxLife) {
        this.vortexEffects.splice(i, 1);
        continue;
      }
      const t = v.life / v.maxLife;
      const r = Math.sin(t * Math.PI) * 95;
      this.fxGraphic.fillStyle(0x04030b, 0.85 * (1 - t));
      this.fxGraphic.fillCircle(v.x, v.y, r * 0.65);
      this.fxGraphic.lineStyle(3, 0xb89cff, 1 - t);
      this.fxGraphic.strokeCircle(v.x, v.y, r);
    }

    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const pt = this.popTexts[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.text.destroy();
        this.popTexts.splice(i, 1);
        continue;
      }
      const t = pt.life / pt.maxLife;
      pt.text.y += pt.vy * dt;
      pt.text.setAlpha(1 - t * t);
    }
  }

  private triggerScreenShake(intensity: number, duration: number) {
    if (!this.settings.screenShake || this.settings.reducedMotion) return;
    this.cameras.main.shake(duration, intensity);
  }

  private getObjectiveProgress() {
    return this.level.objectives.map((obj) => {
      let current = 0;
      if (obj.kind === 'clear') current = Math.max(0, obj.target - this.grid.size);
      else if (obj.kind === 'rescue') current = this.creaturesRescued;
      else if (obj.kind === 'crystal') current = this.crystalsActivated;
      else if (obj.kind === 'star') current = this.starsCollected;
      else if (obj.kind === 'barrier') current = this.barriersBroken;
      else if (obj.kind === 'boss') current = this.bossMaxHp - this.bossHp;
      else if (obj.kind === 'score') current = this.score;

      return {
        kind: obj.kind,
        label: obj.label,
        current: Math.min(obj.target, current),
        target: obj.target,
        done: current >= obj.target,
      };
    });
  }

  private getWorldEnergy(): number {
    const progress = this.getObjectiveProgress();
    if (progress.length === 0) return 0.5;
    const sum = progress.reduce((acc, p) => acc + Math.min(1, p.current / Math.max(1, p.target)), 0);
    return Math.max(0, Math.min(1, sum / progress.length));
  }

  private checkEndState() {
    if (this.gameEnded) return;

    // Victory check
    const objs = this.getObjectiveProgress();
    if (this.level.mode !== 'endless' && objs.every((o) => o.done)) {
      this.finishLevel(true);
      return;
    }

    // Board completely cleared
    if (this.grid.size === 0 && !this.level.boss) {
      this.finishLevel(true);
      return;
    }

    // Danger line defeat check
    let breached = false;
    this.grid.forEach((b) => {
      if (b.y + RADIUS >= DANGER_Y) breached = true;
    });
    if (breached) {
      if (this.level.mode === 'endless' && this.score >= this.endlessScoreTarget) {
        this.finishLevel(true);
      } else {
        this.finishLevel(false);
      }
      return;
    }

    // Out of moves defeat check
    if (this.level.moves > 0 && this.movesLeft <= 0 && this.projectiles.length === 0) {
      this.finishLevel(false);
    }
  }

  private finishLevel(victory: boolean) {
    if (this.gameEnded) return;
    this.gameEnded = true;

    if (victory) {
      audioEngine.playVictory();
      // Leftover moves bonus
      const moveBonus = this.movesLeft * 180;
      const timeBonus = Math.round(this.timeLeftSec * 25);
      this.score += moveBonus + timeBonus;
      this.spawnRing(BOARD_W / 2, 340, 320, 0xf5c76b, 0.8);
      this.spawnBurst(BOARD_W / 2, 340, 0xffe89e, 52, 340);
    } else {
      audioEngine.playDefeat();
    }

    const [s1, s2, s3] = this.level.starThresholds;
    const stars = victory ? (this.score >= s3 ? 3 : this.score >= s2 ? 2 : this.score >= s1 ? 1 : 1) : 0;
    const coinsEarned = victory ? this.level.rewardCoins + stars * 35 : Math.max(20, Math.round(this.score / 80));
    const gemsEarned = victory ? this.level.rewardGems + (stars === 3 ? 2 : 0) : 0;

    const result: LevelResult = {
      victory,
      level: this.level,
      score: this.score,
      stars,
      coinsEarned,
      gemsEarned,
      maxCombo: this.maxCombo,
      bubblesPopped: this.bubblesPopped,
      creaturesRescued: this.creaturesRescued,
      crystalsActivated: this.crystalsActivated,
      bossDefeated: this.bossDefeated,
      powerUpsUsed: this.powerUpsUsed,
      isNewBest: false,
      nextLevelId: victory ? this.callbacks.getNextLevelId(this.level.id) : undefined,
    };

    this.emitHud();
    window.setTimeout(() => {
      this.callbacks.onLevelComplete(result);
    }, victory ? 750 : 420);
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      score: this.score,
      movesLeft: this.movesLeft,
      timeLeftSec: Math.ceil(this.timeLeftSec),
      combo: this.combo,
      maxCombo: this.maxCombo,
      evolutionTier: this.evolutionTier,
      evolutionCharge: this.evolutionCharge,
      worldEnergy: this.getWorldEnergy(),
      gravity: this.gravity,
      allowGravityShift: this.level.allowGravityShift,
      shieldActive: this.shieldActive,
      freezeTimeLeftSec: Math.ceil(this.freezeTimeLeftSec),
      activePowerUp: this.activePowerUp,
      objectives: this.getObjectiveProgress(),
      boss: this.level.boss
        ? {
            name: this.level.boss.name,
            hp: this.bossHp,
            maxHp: this.bossMaxHp,
            shieldsLeft: this.bossShields,
            attackProgress: Math.min(1, this.bossAttackTimer / this.level.boss.attackIntervalMs),
          }
        : undefined,
      currentColor: this.currentColor,
      nextColor: this.nextColor,
      shotsUntilDescent:
        this.level.descentShotsInterval > 0
          ? Math.max(0, this.level.descentShotsInterval - this.shotsSinceDescent)
          : 0,
      descentInterval: this.level.descentShotsInterval,
      levelTitle: this.level.title,
      levelSubtitle: this.level.subtitle,
      mode: this.level.mode,
      worldId: this.level.worldId,
      waveNumber: this.waveNumber,
      hintText: this.hintText,
      isPaused: this.isPaused,
    });
  }
}
