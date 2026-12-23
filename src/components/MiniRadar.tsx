import React from 'react';
import { MUNICIPALITIES, VENUES } from '../data/gameData';
import type { RadarSnapshot } from '../types';

interface MiniRadarProps {
  snapshot: RadarSnapshot;
  townLabel: string;
  onOpenFullMap: () => void;
}

const WORLD_EXTENT = 124; // maps [-124, 124] onto radar diameter

function mapCoord(v: number): number {
  const clamped = Math.max(-WORLD_EXTENT, Math.min(WORLD_EXTENT, v));
  return 50 + (clamped / WORLD_EXTENT) * 44;
}

export const MiniRadar: React.FC<MiniRadarProps> = ({ snapshot, townLabel, onOpenFullMap }) => {
  const px = mapCoord(snapshot.px);
  const pz = mapCoord(snapshot.pz);
  // Convert Three.js rotY (0 facing +Z, +PI/2 facing +X) to CSS clockwise degrees from north (-Z)
  const headingDeg = 180 - (snapshot.rotY * 180) / Math.PI;

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="Abrir Mapa Completo [Clique]"
      className="group relative flex flex-col items-center pointer-events-auto focus:outline-none"
    >
      <div className="relative w-32 h-32 md:w-36 md:h-36 rounded-full bg-slate-950/90 border-2 border-cyan-400/50 shadow-2xl overflow-hidden group-hover:border-amber-400 transition-colors">
        {/* Subtle Radar Rings & Crosshair */}
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.28" />
              <stop offset="70%" stopColor="#0f172a" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0.85" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="49" fill="url(#radarGlow)" />
          <circle cx="50" cy="50" r="34" fill="none" stroke="#334155" strokeWidth="0.6" strokeDasharray="2 2" />
          <circle cx="50" cy="50" r="18" fill="none" stroke="#334155" strokeWidth="0.6" />
          <line x1="50" y1="4" x2="50" y2="96" stroke="#1e293b" strokeWidth="0.6" />
          <line x1="4" y1="50" x2="96" y2="50" stroke="#1e293b" strokeWidth="0.6" />

          {/* Highway lines */}
          <line x1="50" y1="50" x2={mapCoord(0)} y2={mapCoord(-96)} stroke="#475569" strokeWidth="1.2" />
          <line x1="50" y1="50" x2={mapCoord(86)} y2={mapCoord(-76)} stroke="#475569" strokeWidth="1.2" />
          <line x1="50" y1="50" x2={mapCoord(96)} y2={mapCoord(12)} stroke="#475569" strokeWidth="1.2" />
          <line x1="50" y1="50" x2={mapCoord(-86)} y2={mapCoord(72)} stroke="#92400e" strokeWidth="1.2" />
          <line x1="50" y1="50" x2={mapCoord(-90)} y2={mapCoord(-56)} stroke="#7c2d12" strokeWidth="1.2" />

          {/* 6 Municipalities */}
          {MUNICIPALITIES.map((m) => (
            <circle
              key={m.id}
              cx={mapCoord(m.pos.x)}
              cy={mapCoord(m.pos.z)}
              r={m.id === 'mossoro' ? 3.5 : 2.8}
              fill={m.color}
              opacity="0.85"
            />
          ))}

          {/* 5 Mossoró Venues */}
          {VENUES.map((v) => (
            <rect
              key={v.id}
              x={mapCoord(v.pos.x) - 1.5}
              y={mapCoord(v.pos.z) - 1.5}
              width="3"
              height="3"
              rx="0.6"
              fill={v.color}
              stroke="#ffffff"
              strokeWidth="0.35"
            />
          ))}

          {/* Vaqueiro Statue Pin at Praça do Pax (4.8, 4.8) */}
          <circle cx={mapCoord(4.8)} cy={mapCoord(4.8)} r="1.8" fill="#f97316" stroke="#fef08a" strokeWidth="0.5" />

          {/* Uncollected 3D Coins & Treasure Chests */}
          {snapshot.collectibles.map((c) => (
            <circle
              key={c.id}
              cx={mapCoord(c.x)}
              cy={mapCoord(c.z)}
              r={c.kind === 'chest' ? 2.1 : 1.15}
              fill={c.kind === 'chest' ? '#22d3ee' : '#facc15'}
              stroke={c.kind === 'chest' ? '#ffffff' : 'none'}
              strokeWidth="0.4"
            />
          ))}

          {/* Live Remote Multiplayer Players */}
          {snapshot.remotePlayers.map((rp) => (
            <circle
              key={rp.id}
              cx={mapCoord(rp.x)}
              cy={mapCoord(rp.z)}
              r="2.2"
              fill="#4ade80"
              stroke="#052e16"
              strokeWidth="0.6"
            />
          ))}

          {/* Active Race Checkpoint or Delivery Target */}
          {snapshot.checkpoint && (
            <circle
              cx={mapCoord(snapshot.checkpoint.x)}
              cy={mapCoord(snapshot.checkpoint.z)}
              r="3.2"
              fill="none"
              stroke="#facc15"
              strokeWidth="1.2"
            />
          )}
          {snapshot.deliveryTarget && (
            <circle
              cx={mapCoord(snapshot.deliveryTarget.x)}
              cy={mapCoord(snapshot.deliveryTarget.z)}
              r="3.4"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.2"
            />
          )}

          {/* Player Directional Arrow & Vision Cone */}
          <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
            <path d="M 0 -2 L -6 -13 A 14 14 0 0 1 6 -13 Z" fill="#22d3ee" opacity="0.22" />
            <polygon points="0,-4.4 3.1,3.2 0,1.6 -3.1,3.2" fill="#ffffff" stroke="#06b6d4" strokeWidth="0.8" />
          </g>
        </svg>

        {/* Compass N label */}
        <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-black text-cyan-300 tracking-wider">
          N
        </span>
      </div>

      {/* Compact GPS Strip */}
      <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/90 border border-slate-700 text-[10px] font-bold text-slate-200 shadow-lg flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
        <span className="truncate max-w-[125px]">{townLabel}</span>
      </div>
    </button>
  );
};
