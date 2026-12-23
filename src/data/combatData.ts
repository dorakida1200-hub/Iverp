import type { EmoteId, WeaponId } from '../types';

export type CombatAttackId =
  | 'soco'
  | 'tapa'
  | 'voadora'
  | 'empurrao'
  | 'porrete'
  | 'martelo'
  | 'peixeira'
  | 'taco'
  | 'garrafada'
  | 'chinelo'
  | 'estilingue'
  | 'pistola'
  | 'bomba';

export type CombatSfxKind = 'bonk' | 'slap' | 'slash' | 'shot' | 'explosion';

export interface CombatWeaponDef {
  id: CombatAttackId;
  equipWeapon: WeaponId; // 3D prop held in right hand ('none' for unarmed strikes)
  label: string;
  shortLabel: string;
  emoji: string;
  category: 'arma' | 'golpe' | 'distancia';
  damage: number;
  range: number;
  knockback: number;
  cooldownMs: number;
  aoeRadius?: number;
  isRanged?: boolean;
  projectileSpeed?: number;
  projectileColor?: number;
  emote: EmoteId;
  sfx: CombatSfxKind;
  hitVerb: string;
  desc: string;
}

export const RESPAWN_SECONDS = 10;
export const MAX_PLAYER_HP = 100;

export const COMBAT_ARSENAL: CombatWeaponDef[] = [
  // === ARMAS CORPO A CORPO (PORRETES & CONFIÁVEIS) ===
  {
    id: 'porrete',
    equipWeapon: 'porrete',
    label: 'Porrete de Madeira',
    shortLabel: 'Porrete',
    emoji: '🪵',
    category: 'arma',
    damage: 28,
    range: 3.6,
    knockback: 3.2,
    cooldownMs: 650,
    emote: 'attack_swing',
    sfx: 'bonk',
    hitVerb: 'deu uma porretada em',
    desc: 'Clássico tacape do sertão — bonk pesado!',
  },
  {
    id: 'martelo',
    equipWeapon: 'martelo',
    label: 'Martelão Gigante',
    shortLabel: 'Martelão',
    emoji: '🔨',
    category: 'arma',
    damage: 36,
    range: 3.8,
    knockback: 4.4,
    cooldownMs: 850,
    emote: 'attack_swing',
    sfx: 'bonk',
    hitVerb: 'amassou com o Martelão',
    desc: 'Marretada cartoon que joga longe!',
  },
  {
    id: 'taco',
    equipWeapon: 'taco',
    label: 'Taco de Beisebol',
    shortLabel: 'Taco',
    emoji: '🏏',
    category: 'arma',
    damage: 30,
    range: 3.7,
    knockback: 5.0,
    cooldownMs: 700,
    emote: 'attack_swing',
    sfx: 'bonk',
    hitVerb: 'mandou um home run em',
    desc: 'Empurrão absurdo pra voar pela praça!',
  },
  {
    id: 'peixeira',
    equipWeapon: 'peixeira',
    label: 'Peixeira Sertaneja',
    shortLabel: 'Peixeira',
    emoji: '🔪',
    category: 'arma',
    damage: 34,
    range: 3.3,
    knockback: 2.2,
    cooldownMs: 550,
    emote: 'attack_swing',
    sfx: 'slash',
    hitVerb: 'passou a peixeira em',
    desc: 'Corte rápido e letal no estilo lampião!',
  },
  {
    id: 'garrafada',
    equipWeapon: 'garrafada',
    label: 'Garrafada de Boteco',
    shortLabel: 'Garrafada',
    emoji: '🍾',
    category: 'arma',
    damage: 24,
    range: 3.2,
    knockback: 2.6,
    cooldownMs: 620,
    emote: 'attack_swing',
    sfx: 'bonk',
    hitVerb: 'quebrou uma garrafa em',
    desc: 'Clássica confusão de mesa de bar!',
  },

  // === ARMAS À DISTÂNCIA & EXPLOSIVOS ===
  {
    id: 'chinelo',
    equipWeapon: 'chinelo',
    label: 'Chinelada Havaiana',
    shortLabel: 'Chinelada',
    emoji: '🩴',
    category: 'distancia',
    damage: 26,
    range: 13.5,
    knockback: 2.8,
    cooldownMs: 700,
    isRanged: true,
    projectileSpeed: 21,
    projectileColor: 0x38bdf8,
    emote: 'attack_shoot',
    sfx: 'slap',
    hitVerb: 'acertou uma chinelada voadora em',
    desc: 'Mira teleguiada de mãe nordestina!',
  },
  {
    id: 'estilingue',
    equipWeapon: 'estilingue',
    label: 'Baladeira / Estilingue',
    shortLabel: 'Baladeira',
    emoji: '🪃',
    category: 'distancia',
    damage: 22,
    range: 15.0,
    knockback: 1.9,
    cooldownMs: 520,
    isRanged: true,
    projectileSpeed: 26,
    projectileColor: 0xd97706,
    emote: 'attack_shoot',
    sfx: 'shot',
    hitVerb: 'deu uma pedrada de baladeira em',
    desc: 'Disparo rápido de pedrinha à distância!',
  },
  {
    id: 'pistola',
    equipWeapon: 'pistola',
    label: 'Pistola de Choque',
    shortLabel: 'Pistola',
    emoji: '🔫',
    category: 'distancia',
    damage: 34,
    range: 17.0,
    knockback: 2.5,
    cooldownMs: 680,
    isRanged: true,
    projectileSpeed: 30,
    projectileColor: 0xfacc15,
    emote: 'attack_shoot',
    sfx: 'shot',
    hitVerb: 'meteu bala de choque em',
    desc: 'Tiros rápidos de longo alcance!',
  },
  {
    id: 'bomba',
    equipWeapon: 'bomba',
    label: 'Bomba de São João',
    shortLabel: 'Bomba',
    emoji: '💣',
    category: 'distancia',
    damage: 46,
    range: 12.0,
    aoeRadius: 4.5,
    knockback: 5.4,
    cooldownMs: 1150,
    isRanged: true,
    projectileSpeed: 15,
    projectileColor: 0xef4444,
    emote: 'attack_shoot',
    sfx: 'explosion',
    hitVerb: 'explodiu uma Bomba de São João em',
    desc: 'Explosão em área que derruba geral!',
  },

  // === GOLPES CORPO A CORPO (MÃOS & PÉS) ===
  {
    id: 'soco',
    equipWeapon: 'none',
    label: 'Soco Direto',
    shortLabel: 'Soco',
    emoji: '👊',
    category: 'golpe',
    damage: 18,
    range: 2.8,
    knockback: 2.0,
    cooldownMs: 420,
    emote: 'attack_punch',
    sfx: 'slap',
    hitVerb: 'deu um socão em',
    desc: 'Direto rápido no queixo!',
  },
  {
    id: 'tapa',
    equipWeapon: 'none',
    label: 'Tapão Estalado',
    shortLabel: 'Tapa',
    emoji: '👋',
    category: 'golpe',
    damage: 14,
    range: 2.9,
    knockback: 2.4,
    cooldownMs: 380,
    emote: 'attack_punch',
    sfx: 'slap',
    hitVerb: 'deu um tapão estalado em',
    desc: 'Aquele tapa que ecoa na praça inteira!',
  },
  {
    id: 'voadora',
    equipWeapon: 'none',
    label: 'Voadora / Chute',
    shortLabel: 'Voadora',
    emoji: '🦶',
    category: 'golpe',
    damage: 26,
    range: 3.5,
    knockback: 4.6,
    cooldownMs: 750,
    emote: 'attack_kick',
    sfx: 'bonk',
    hitVerb: 'aplicou uma voadora em',
    desc: 'Pulo com dois pés no peito!',
  },
  {
    id: 'empurrao',
    equipWeapon: 'none',
    label: 'Empurrão Forte',
    shortLabel: 'Empurrão',
    emoji: '💥',
    category: 'golpe',
    damage: 12,
    range: 3.1,
    knockback: 5.5,
    cooldownMs: 520,
    emote: 'attack_punch',
    sfx: 'slap',
    hitVerb: 'empurrou longe',
    desc: 'Joga o adversário voando pra trás!',
  },
];

export const COMBAT_MAP: Record<CombatAttackId, CombatWeaponDef> = Object.fromEntries(
  COMBAT_ARSENAL.map((w) => [w.id, w])
) as Record<CombatAttackId, CombatWeaponDef>;

export const VALID_WEAPON_IDS: ReadonlySet<string> = new Set<WeaponId>([
  'none',
  'porrete',
  'martelo',
  'peixeira',
  'taco',
  'garrafada',
  'chinelo',
  'estilingue',
  'pistola',
  'bomba',
]);
