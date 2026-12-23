import type { AchievementDef } from '../types';

export interface RankDef {
  level: number;
  minXp: number;
  title: string;
  emoji: string;
  badgeColor: string;
}

export const RANKS: RankDef[] = [
  { level: 1, minXp: 0, title: 'Calouro do Moscool', emoji: '🌱', badgeColor: '#34d399' },
  { level: 2, minXp: 100, title: 'Andarilho da Praça', emoji: '👟', badgeColor: '#38bdf8' },
  { level: 3, minXp: 240, title: 'Forrozeiro Nato', emoji: '🪗', badgeColor: '#fbbf24' },
  { level: 4, minXp: 420, title: 'Vaqueiro do Sertão', emoji: '🤠', badgeColor: '#f97316' },
  { level: 5, minXp: 660, title: 'Estrela da Estação', emoji: '🎡', badgeColor: '#f472b6' },
  { level: 6, minXp: 960, title: 'Piloto das Rodovias', emoji: '🏁', badgeColor: '#a855f7' },
  { level: 7, minXp: 1340, title: 'Embaixador de Tibau', emoji: '🏖️', badgeColor: '#06b6d4' },
  { level: 8, minXp: 1800, title: 'Patrão das Salinas', emoji: '💎', badgeColor: '#60a5fa' },
  { level: 9, minXp: 2380, title: 'Lenda de Mossoró', emoji: '👑', badgeColor: '#facc15' },
  { level: 10, minXp: 3100, title: 'Rei do Moscool RN', emoji: '🌟', badgeColor: '#fb7185' },
];

export interface LevelInfo {
  level: number;
  title: string;
  emoji: string;
  badgeColor: string;
  xp: number;
  currentFloor: number;
  nextXp: number;
  progressPct: number;
  isMax: boolean;
}

export function getLevelInfo(xp: number): LevelInfo {
  let current = RANKS[0];
  let next: RankDef | null = RANKS[1];

  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
      break;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      emoji: current.emoji,
      badgeColor: current.badgeColor,
      xp,
      currentFloor: current.minXp,
      nextXp: current.minXp,
      progressPct: 100,
      isMax: true,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = Math.max(0, Math.min(100, Math.round(((xp - current.minXp) / span) * 100)));

  return {
    level: current.level,
    title: current.title,
    emoji: current.emoji,
    badgeColor: current.badgeColor,
    xp,
    currentFloor: current.minXp,
    nextXp: next.minXp,
    progressPct,
    isMax: false,
  };
}

export const ACHIEVEMENTS_DEF: AchievementDef[] = [
  {
    id: 'coin_hunter',
    emoji: '🪙',
    title: 'Caçador de Moedas',
    desc: 'Colete 5 moedas ou baús 3D espalhados pelo mapa.',
    rewardCoins: 40,
    rewardXp: 60,
  },
  {
    id: 'treasure_hunter',
    emoji: '💎',
    title: 'Caçador de Tesouros',
    desc: 'Encontre e abra um Baú Regional escondido nos municípios.',
    rewardCoins: 60,
    rewardXp: 80,
  },
  {
    id: 'rn_explorer',
    emoji: '🧭',
    title: 'Pé na Estrada RN',
    desc: 'Visite pelo menos 3 municípios diferentes no mundo aberto.',
    rewardCoins: 55,
    rewardXp: 75,
  },
  {
    id: 'stage_king',
    emoji: '🪩',
    title: 'Rei do Palco',
    desc: 'Dance no palco da Estação das Artes ou na Balada Neon.',
    rewardCoins: 35,
    rewardXp: 50,
  },
  {
    id: 'highway_champ',
    emoji: '🏆',
    title: 'Campeão da Rodovia',
    desc: 'Complete uma corrida oficial de animais ou uma entrega do RN.',
    rewardCoins: 65,
    rewardXp: 90,
  },
  {
    id: 'social_star',
    emoji: '💬',
    title: 'Social do Moscool',
    desc: 'Adicione um amigo ou converse no chat privado com alguém.',
    rewardCoins: 30,
    rewardXp: 45,
  },
  {
    id: 'photographer',
    emoji: '📸',
    title: 'Fotógrafo Oficial',
    desc: 'Capture uma foto Polaroid 3D usando o Modo Foto do Moscool.',
    rewardCoins: 35,
    rewardXp: 50,
  },
  {
    id: 'mossoro_tycoon',
    emoji: '👑',
    title: 'Magnata de Mossoró',
    desc: 'Acumule 500 Moscools na sua carteira.',
    rewardCoins: 100,
    rewardXp: 120,
  },
];

export interface WheelPrize {
  id: string;
  label: string;
  shortLabel: string;
  emoji: string;
  coins: number;
  xp: number;
  color: string;
}

export const WHEEL_PRIZES: WheelPrize[] = [
  { id: 'w1', label: 'Mega Jackpot Junino!', shortLabel: '+150 🪙', emoji: '👑', coins: 150, xp: 90, color: '#f59e0b' },
  { id: 'w2', label: 'Chuva de Moscools', shortLabel: '+45 🪙', emoji: '🪙', coins: 45, xp: 30, color: '#10b981' },
  { id: 'w3', label: 'Bônus de XP Forró', shortLabel: '+95 XP', emoji: '⚡', coins: 20, xp: 95, color: '#6366f1' },
  { id: 'w4', label: 'Prêmio das Salinas', shortLabel: '+80 🪙', emoji: '💎', coins: 80, xp: 50, color: '#06b6d4' },
  { id: 'w5', label: 'Lanche da Praça', shortLabel: '+30 🪙', emoji: '☕', coins: 30, xp: 25, color: '#ec4899' },
  { id: 'w6', label: 'Turbo do Vaqueiro', shortLabel: '+65 🪙', emoji: '🤠', coins: 65, xp: 55, color: '#f97316' },
  { id: 'w7', label: 'Estrela de Tibau', shortLabel: '+50 🪙', emoji: '🏖️', coins: 50, xp: 40, color: '#8b5cf6' },
  { id: 'w8', label: 'Bônus de XP Estação', shortLabel: '+70 XP', emoji: '🎡', coins: 35, xp: 70, color: '#14b8a6' },
];
