import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import Phaser from 'phaser';
import { BOARD_H, BOARD_W, NebulaScene, type SceneCallbacks } from '../game/phaser/NebulaScene';
import type { GameSettings, LevelConfig, PowerUpId } from '../game/types';

export interface PhaserCanvasHandle {
  activatePowerUp: (id: PowerUpId) => void;
  cycleGravity: () => void;
  swapOrbs: () => void;
  setPaused: (paused: boolean) => void;
  updateSettings: (settings: GameSettings) => void;
}

interface PhaserCanvasProps {
  level: LevelConfig;
  settings: GameSettings;
  equippedSkin: string;
  equippedTrail: string;
  callbacks: SceneCallbacks;
  restartKey: number;
}

export const PhaserCanvas = forwardRef<PhaserCanvasHandle, PhaserCanvasProps>(
  ({ level, settings, equippedSkin, equippedTrail, callbacks, restartKey }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const gameRef = useRef<Phaser.Game | null>(null);
    const sceneRef = useRef<NebulaScene | null>(null);
    const callbacksRef = useRef(callbacks);
    callbacksRef.current = callbacks;

    useImperativeHandle(ref, () => ({
      activatePowerUp: (id: PowerUpId) => sceneRef.current?.activatePowerUp(id),
      cycleGravity: () => sceneRef.current?.cycleGravity(),
      swapOrbs: () => sceneRef.current?.swapOrbs(),
      setPaused: (paused: boolean) => sceneRef.current?.setPaused(paused),
      updateSettings: (s: GameSettings) => sceneRef.current?.updateSettings(s),
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new NebulaScene();
      sceneRef.current = scene;

      const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: container,
        width: BOARD_W,
        height: BOARD_H,
        transparent: true,
        banner: false,
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        input: {
          activePointers: 2,
        },
        scene: [],
      });

      gameRef.current = game;

      game.scene.add('NebulaScene', scene, false);
      game.scene.start('NebulaScene', {
        level,
        settings,
        equippedSkin,
        equippedTrail,
        callbacks: {
          onHudUpdate: (snap: Parameters<SceneCallbacks['onHudUpdate']>[0]) => callbacksRef.current.onHudUpdate(snap),
          onLevelComplete: (res: Parameters<SceneCallbacks['onLevelComplete']>[0]) =>
            callbacksRef.current.onLevelComplete(res),
          onPowerUpConsume: (id: PowerUpId) => callbacksRef.current.onPowerUpConsume(id),
          getPowerUpCount: (id: PowerUpId) => callbacksRef.current.getPowerUpCount(id),
          getNextLevelId: (id: string) => callbacksRef.current.getNextLevelId(id),
        },
      });

      return () => {
        sceneRef.current = null;
        game.destroy(true);
        gameRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [level.id, restartKey]);

    useEffect(() => {
      sceneRef.current?.updateSettings(settings);
    }, [settings]);

    return (
      <div
        id="phaser-container"
        ref={containerRef}
        className="relative w-full h-full flex items-center justify-center touch-none select-none"
      />
    );
  }
);

PhaserCanvas.displayName = 'PhaserCanvas';
