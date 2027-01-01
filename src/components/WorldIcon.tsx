import {
  Bomb,
  CircleDot,
  Compass,
  Orbit,
  RefreshCw,
  Shield,
  Snowflake,
  Sparkles,
  Split,
  Zap,
} from 'lucide-react';
import type { PowerUpId } from '../game/types';

export function NebulaCrest({ size = 56, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="nebulaCore" cx="40%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#FFF6D6" />
          <stop offset="45%" stopColor="#E8B85B" />
          <stop offset="100%" stopColor="#3B6BB8" />
        </radialGradient>
        <linearGradient id="nebulaRing" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5D68A" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#7CE0E8" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#E8B85B" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <ellipse
        cx="40"
        cy="40"
        rx="34"
        ry="13"
        transform="rotate(-24 40 40)"
        stroke="url(#nebulaRing)"
        strokeWidth="2.4"
      />
      <circle cx="40" cy="40" r="19" fill="url(#nebulaCore)" />
      <circle cx="40" cy="40" r="24" stroke="#E8B85B" strokeOpacity="0.32" strokeWidth="1.2" />
      <circle cx="33" cy="32" r="4.5" fill="#FFFFFF" fillOpacity="0.72" />
      <circle cx="67" cy="27" r="3" fill="#F5D68A" />
      <circle cx="14" cy="53" r="2.2" fill="#7CE0E8" />
    </svg>
  );
}

export function PowerUpIcon({ id, className = 'w-4 h-4' }: { id: PowerUpId; className?: string }) {
  switch (id) {
    case 'cosmic_bomb':
      return <Bomb className={className} />;
    case 'rainbow_orb':
      return <Sparkles className={className} />;
    case 'plasma_laser':
      return <Zap className={className} />;
    case 'black_hole':
      return <Orbit className={className} />;
    case 'time_freeze':
      return <Snowflake className={className} />;
    case 'bubble_splitter':
      return <Split className={className} />;
    case 'gravity_controller':
      return <Compass className={className} />;
    case 'energy_shield':
      return <Shield className={className} />;
    default:
      return <CircleDot className={className} />;
  }
}

export function GravityArrowIcon({ dir, className = 'w-4 h-4' }: { dir: 'down' | 'up' | 'left' | 'right'; className?: string }) {
  const deg = dir === 'down' ? 0 : dir === 'left' ? 90 : dir === 'up' ? 180 : 270;
  return (
    <span className="inline-flex transition-transform duration-200" style={{ transform: `rotate(${deg}deg)` }}>
      <RefreshCw className={className} />
    </span>
  );
}
