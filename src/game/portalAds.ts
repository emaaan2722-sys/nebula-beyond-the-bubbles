/**
 * Unified Web Game Portal SDK Adapter
 * Automatically connects to CrazyGames SDK v3 or Poki SDK when hosted on those portals
 * for real ad monetization with zero upfront publishing fees.
 * Falls back safely in local/offline/standalone previews.
 */

interface CrazyGamesSDK {
  ad?: {
    requestAd: (
      type: 'rewarded' | 'midgame',
      callbacks: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: unknown) => void;
      }
    ) => void;
  };
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
}

interface PokiSDK {
  rewardedBreak?: () => Promise<boolean>;
  commercialBreak?: () => Promise<void>;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
    PokiSDK?: PokiSDK;
  }
}

export type PortalPlatform = 'crazygames' | 'poki' | 'standalone';

export function detectPortal(): PortalPlatform {
  if (typeof window === 'undefined') return 'standalone';
  if (window.CrazyGames?.SDK) return 'crazygames';
  if (window.PokiSDK) return 'poki';
  return 'standalone';
}

export function notifyGameplayStart(): void {
  try {
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
    window.PokiSDK?.gameplayStart?.();
  } catch {
    // Ignore SDK errors in standalone environments
  }
}

export function notifyGameplayStop(): void {
  try {
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
    window.PokiSDK?.gameplayStop?.();
  } catch {
    // Ignore SDK errors in standalone environments
  }
}

export function notifyVictoryCelebration(): void {
  try {
    window.CrazyGames?.SDK?.game?.happytime?.();
  } catch {
    // Ignore SDK errors in standalone environments
  }
}

export async function requestPortalRewardedAd(): Promise<{
  handledByPortal: boolean;
  rewarded: boolean;
}> {
  const platform = detectPortal();

  if (platform === 'crazygames' && window.CrazyGames?.SDK?.ad) {
    return new Promise((resolve) => {
      try {
        window.CrazyGames!.SDK!.ad!.requestAd('rewarded', {
          adFinished: () => resolve({ handledByPortal: true, rewarded: true }),
          adError: () => resolve({ handledByPortal: true, rewarded: false }),
        });
      } catch {
        resolve({ handledByPortal: false, rewarded: false });
      }
    });
  }

  if (platform === 'poki' && window.PokiSDK?.rewardedBreak) {
    try {
      const success = await window.PokiSDK.rewardedBreak();
      return { handledByPortal: true, rewarded: Boolean(success) };
    } catch {
      return { handledByPortal: false, rewarded: false };
    }
  }

  return { handledByPortal: false, rewarded: false };
}
