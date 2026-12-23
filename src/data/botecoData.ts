import type { ConsumableId, PhotoFilterId, SocialStatusId } from '../types';

export interface BotecoItemDef {
  id: Exclude<ConsumableId, 'none'>;
  kind: 'drink' | 'food';
  label: string;
  shortLabel: string;
  subtitle: string;
  emoji: string;
  drunkDelta: number; // positive = gets drunk, negative = sobers up
  accent: string;
  speechLines: string[];
}

export const BOTECO_DRINKS: BotecoItemDef[] = [
  {
    id: 'ypioca',
    kind: 'drink',
    label: 'Ypióca (Cachaça)',
    shortLabel: 'Ypióca',
    subtitle: 'Clássica empalhada • Dose forte (+26%)',
    emoji: '🥃',
    drunkDelta: 26,
    accent: '#d97706',
    speechLines: [
      'Desce uma dose de Ypióca! 🥃🔥',
      'Ypióca geladinha no grau! 🥃',
      'Ô Ypióca arretada, menino! 🥃✨',
    ],
  },
  {
    id: 'pitu',
    kind: 'drink',
    label: 'Pitú (Cachaça)',
    shortLabel: 'Pitú',
    subtitle: 'Mania de brasileiro • Dose pura (+28%)',
    emoji: '🦞',
    drunkDelta: 28,
    accent: '#ef4444',
    speechLines: [
      'Aí sim, uma Pitú bem gelada! 🦞🥃',
      'Bora de Pitú que hoje o papo rende! 🦞🔥',
      'Pitú no copo americano! Saúde! 🦞',
    ],
  },
  {
    id: 'c51',
    kind: 'drink',
    label: '51 (Cachaça)',
    shortLabel: '51',
    subtitle: 'Uma boa ideia • Dose dupla (+26%)',
    emoji: '🍾',
    drunkDelta: 26,
    accent: '#16a34a',
    speechLines: [
      '51: uma boa ideia no rolê! 🍾🥃',
      'Bota outra dose de 51 aí, patrão! 🍾',
      'Brindando com 51 em Mossoró! 🍾✨',
    ],
  },
  {
    id: 'agua_coco',
    kind: 'drink',
    label: 'Água de Coco',
    shortLabel: 'Coco',
    subtitle: 'Hidrata e baixa a cachaça (-32%)',
    emoji: '🥥',
    drunkDelta: -32,
    accent: '#22c55e',
    speechLines: [
      'Água de coco gelada pra refrescar! 🥥',
      'Hidratando no sol de Mossoró! 🥥☀️',
    ],
  },
  {
    id: 'cafe',
    kind: 'drink',
    label: 'Café Forte',
    shortLabel: 'Café',
    subtitle: 'Cura a embriaguez rapidinho (-38%)',
    emoji: '☕',
    drunkDelta: -38,
    accent: '#92400e',
    speechLines: [
      'Cafezinho forte pra voltar ao eixo! ☕',
      'Agora sim, um café quentinho! ☕✨',
    ],
  },
];

export const BOTECO_FOODS: BotecoItemDef[] = [
  {
    id: 'carne_sol',
    kind: 'food',
    label: 'Carne de Sol c/ Macaxeira',
    shortLabel: 'Carne de Sol',
    subtitle: 'Tira-gosto raiz de Mossoró (-16%)',
    emoji: '🥩',
    drunkDelta: -16,
    accent: '#b45309',
    speechLines: [
      'Comendo uma Carne de Sol com macaxeira! 🥩😋',
      'Esse tira-gosto tá bom demais! 🥩🔥',
    ],
  },
  {
    id: 'cuscuz',
    kind: 'food',
    label: 'Cuscuz c/ Ovo e Coalho',
    shortLabel: 'Cuscuz',
    subtitle: 'Sustança nordestina (-18%)',
    emoji: '🌽',
    drunkDelta: -18,
    accent: '#eab308',
    speechLines: [
      'Cuscuz quentinho com queijo coalho! 🌽💛',
      'Nada melhor que um cuscuz bem feito! 🌽😋',
    ],
  },
  {
    id: 'pastel',
    kind: 'food',
    label: 'Pastel de Feira',
    shortLabel: 'Pastel',
    subtitle: 'Crocante e quentinho (-12%)',
    emoji: '🥟',
    drunkDelta: -12,
    accent: '#f59e0b',
    speechLines: [
      'Pastelzinho crocante na hora! 🥟😋',
      'Ô pastel bom danado! 🥟',
    ],
  },
  {
    id: 'espetinho',
    kind: 'food',
    label: 'Espetinho da Praça',
    shortLabel: 'Espetinho',
    subtitle: 'Com farofinha na brasa (-12%)',
    emoji: '🍡',
    drunkDelta: -12,
    accent: '#ea580c',
    speechLines: [
      'Espetinho com farofa na praça! 🍡🔥',
      'Cheiro bom de churrasquinho! 🍡😋',
    ],
  },
  {
    id: 'bolo',
    kind: 'food',
    label: 'Bolo de Milho',
    shortLabel: 'Bolo Milho',
    subtitle: 'Fofinho de São João (-10%)',
    emoji: '🍰',
    drunkDelta: -10,
    accent: '#facc15',
    speechLines: [
      'Bolo de milho fofinho! 🍰✨',
      'Sabor de festa junina o ano todo! 🍰',
    ],
  },
];

export const ALL_BOTECO_ITEMS: BotecoItemDef[] = [...BOTECO_DRINKS, ...BOTECO_FOODS];

export interface SocialStatusDef {
  id: SocialStatusId;
  emoji: string;
  label: string;
  badge: string;
}

export const SOCIAL_STATUSES: SocialStatusDef[] = [
  { id: 'chat', emoji: '💬', label: 'Quero conversar', badge: '💬 Papo aberto' },
  { id: 'drinks', emoji: '🥃', label: 'Bora tomar uma', badge: '🥃 Bora beber' },
  { id: 'dance', emoji: '💃', label: 'Chama pra dançar', badge: '💃 Dançando' },
  { id: 'flirt', emoji: '❤️', label: 'Aberto a paquera', badge: '❤️ Paquera' },
  { id: 'chill', emoji: '🌴', label: 'Só de boa', badge: '🌴 De boa' },
];

export const ICEBREAKER_PROMPTS: string[] = [
  '🎲 Quebra-Gelo: Ypióca, Pitú ou 51 — qual é a melhor cachaça do rolê?',
  '🎲 Quebra-Gelo: Cuscuz com ovo ou carne de sol com macaxeira?',
  '🎲 Quebra-Gelo: Qual é o melhor rolê aqui: Estação das Artes, Praia de Tibau ou Bar?',
  '🎲 Quebra-Gelo: Se você pudesse escolher um superpoder no sertão, qual seria?',
  '🎲 Quebra-Gelo: Quem aqui sabe dançar forró agarradinho de verdade? 🪗',
  '🎲 Quebra-Gelo: Conta uma história engraçada que já aconteceu num rolê com amigos!',
  '🎲 Quebra-Gelo: Sol de meio-dia em Mossoró ou noite de forró na praça?',
  '🎲 Quebra-Gelo: Mande um emoji que resume seu humor hoje! 👇',
  '🎲 Enquete Rápida: Bora todo mundo pra Praia de Tibau ou puxar uma quadrilha na Estação?',
  '🎲 Verdade ou Desafio: Manda um elogio sincero pra alguém que tá aqui na praça agora! ✨',
];

export const DRUNK_AUTO_PHRASES: string[] = [
  '*hic!* Eita que o chão tá balançandoo... 🥴',
  'Moooço, bota mais uma dose aí... *hic!* 🥃',
  'Eu num tô bêbado não, o vento é que tá forte! 🤪',
  '*hic!* Ei, você é meu melhoooor amigo sabia?! 🫂',
  'Tô vendo dois jumentos ali... *hic!* 🫏🫏',
  'Siiimbora pro forróôôô! *hic!* 🪗💫',
  'Ô cachaça boa danada... *hic!* 🥴🥃',
];

export interface DrunkStageInfo {
  stage: 'sober' | 'tipsy' | 'drunk' | 'wasted';
  label: string;
  emoji: string;
  color: string;
}

export function getDrunkStage(level: number): DrunkStageInfo {
  if (level >= 85) {
    return { stage: 'wasted', label: 'Embriagado!', emoji: '🤪', color: '#f43f5e' };
  }
  if (level >= 58) {
    return { stage: 'drunk', label: 'Bêbado', emoji: '🥴', color: '#f97316' };
  }
  if (level >= 28) {
    return { stage: 'tipsy', label: 'Alegre', emoji: '🍻', color: '#facc15' };
  }
  return { stage: 'sober', label: 'Sóbrio', emoji: '😊', color: '#22c55e' };
}

/**
 * Authentically slurs player chat messages when tipsy/drunk so everyone in chat
 * can laugh and tell the character really had one too many cachaças!
 */
export function slurDrunkText(text: string, drunkLevel: number): string {
  if (drunkLevel < 52 || !text.trim()) return text;
  const words = text.trim().split(/\s+/);
  const heavy = drunkLevel >= 82;

  const slurred = words.map((w, idx) => {
    if (w.length <= 2) return w;
    let out = w;
    if (heavy || idx % 2 === 0) {
      // Stretch a vowel playfully
      out = out.replace(/([aeiouáéíóúâêôãõ])/i, (m) => (heavy ? `${m}${m}${m}` : `${m}${m}`));
    }
    if (heavy && idx % 3 === 1) {
      out = out.replace(/s\b/i, 'sh');
    }
    return out;
  });

  if (heavy) {
    const mid = Math.max(1, Math.floor(slurred.length / 2));
    slurred.splice(mid, 0, '*hic!*');
    return `${slurred.join(' ')} 🥴`;
  }
  return `${slurred.join(' ')} *hic!*`;
}

export interface PhotoFilterDef {
  id: PhotoFilterId;
  label: string;
  cssFilter: string;
  overlayTint: string;
  grain: number;
  vignette: number;
  scanlines?: boolean;
  stamp?: string;
}

export const PHOTO_FILTERS: PhotoFilterDef[] = [
  {
    id: 'original',
    label: 'Original',
    cssFilter: 'none',
    overlayTint: 'rgba(0,0,0,0)',
    grain: 0,
    vignette: 0.1,
  },
  {
    id: 'sepia_retro',
    label: 'Sépia Retrô',
    cssFilter: 'sepia(0.92) contrast(1.14) brightness(0.96) saturate(1.18)',
    overlayTint: 'rgba(180, 83, 9, 0.22)',
    grain: 0.22,
    vignette: 0.46,
    stamp: 'SEPIA 1965',
  },
  {
    id: 'neon_cyberpunk',
    label: 'Neon Cyberpunk',
    cssFilter: 'contrast(1.38) saturate(1.9) hue-rotate(-22deg) brightness(1.04)',
    overlayTint: 'rgba(236, 72, 153, 0.14)',
    grain: 0.12,
    vignette: 0.44,
    scanlines: true,
    stamp: 'CYBER 2077',
  },
  {
    id: 'sertao70',
    label: 'Sertão 70s',
    cssFilter: 'sepia(0.42) contrast(1.12) saturate(1.25) hue-rotate(-8deg)',
    overlayTint: 'rgba(217, 119, 6, 0.16)',
    grain: 0.18,
    vignette: 0.38,
    stamp: 'SERTÃO 1978',
  },
  {
    id: 'kodak',
    label: 'Kodak Gold',
    cssFilter: 'contrast(1.14) saturate(1.32) sepia(0.22) brightness(1.04)',
    overlayTint: 'rgba(250, 204, 21, 0.12)',
    grain: 0.14,
    vignette: 0.28,
    stamp: 'KODAK 200',
  },
  {
    id: 'vhs',
    label: 'VHS 94',
    cssFilter: 'contrast(1.22) saturate(1.18) brightness(0.98) hue-rotate(6deg)',
    overlayTint: 'rgba(56, 189, 248, 0.1)',
    grain: 0.24,
    vignette: 0.44,
    scanlines: true,
    stamp: 'PLAY ▶ 1994',
  },
  {
    id: 'pb_cinema',
    label: 'P&B Cinema',
    cssFilter: 'grayscale(1) contrast(1.32) brightness(1.02)',
    overlayTint: 'rgba(15, 23, 42, 0.08)',
    grain: 0.22,
    vignette: 0.52,
    stamp: '35MM NOIR',
  },
  {
    id: 'polaroid',
    label: 'Polaroid',
    cssFilter: 'sepia(0.18) contrast(0.94) brightness(1.08) saturate(1.12)',
    overlayTint: 'rgba(244, 114, 182, 0.1)',
    grain: 0.12,
    vignette: 0.24,
    stamp: 'INSTANT',
  },
  {
    id: 'neon_noite',
    label: 'Noite Retrô',
    cssFilter: 'contrast(1.24) saturate(1.45) hue-rotate(-14deg)',
    overlayTint: 'rgba(168, 85, 247, 0.16)',
    grain: 0.16,
    vignette: 0.42,
    stamp: 'NIGHT 88',
  },
];
