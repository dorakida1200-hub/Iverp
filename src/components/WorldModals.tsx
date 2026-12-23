import React from 'react';
import { Keyboard, MessageSquareLock, X } from 'lucide-react';
import {
  ACCESSORIES,
  CLOTH_COLORS,
  COSTUMES,
  CUTE_OUTFITS,
  FLAGS,
  HAIR_COLORS,
  HAIR_STYLES,
  MOUNTS,
  PETS,
} from '../data/gameData';
import type { AvatarConfig, FriendStatus, NpcTemplate } from '../types';

export type SocialCardAction =
  | 'private_chat'
  | 'poke'
  | 'friend'
  | 'match'
  | 'drink'
  | 'dance'
  | 'hug'
  | 'attack_porrete'
  | 'attack_soco'
  | 'attack_chinelo'
  | 'attack_bomba';

interface SocialCardModalProps {
  npc: NpcTemplate;
  isRealPlayer?: boolean;
  friendStatus: FriendStatus;
  isMatched: boolean;
  pokeCount: number;
  unreadCount: number;
  onClose: () => void;
  onAction: (action: SocialCardAction) => void;
}

export const SocialCardModal: React.FC<SocialCardModalProps> = ({
  npc,
  isRealPlayer = false,
  friendStatus,
  isMatched,
  pokeCount,
  unreadCount,
  onClose,
  onAction,
}) => {
  const flag = FLAGS.find((f) => f.id === npc.flag);
  const costume = COSTUMES.find((c) => c.id === npc.avatar.costume);

  const friendLabel =
    friendStatus === 'friends'
      ? '🤝 Amigos'
      : friendStatus === 'pending'
      ? '⏳ Enviado...'
      : '🤝 Amizade';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong max-w-sm w-full rounded-3xl p-5 space-y-3.5 shadow-2xl border border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-pink-500 flex items-center justify-center text-2xl shrink-0 overflow-hidden ring-2 ring-white/20">
              {npc.photoUrl ? (
                <img
                  src={npc.photoUrl}
                  alt={npc.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                costume?.emoji || flag?.emoji || '😊'
              )}
            </div>
            <div>
              <h3 className="text-lg font-extrabold leading-tight flex items-center gap-1.5">
                <span>{npc.name}</span>
                {flag?.emoji && <span className="text-sm">{flag.emoji}</span>}
              </h3>
              <div className="flex items-center gap-1.5 text-xs text-sky-300 mt-0.5 flex-wrap">
                {isRealPlayer && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 text-emerald-300 font-bold text-[10px]">
                    🟢 ONLINE
                  </span>
                )}
                <span>{npc.identity}</span>
                <span>•</span>
                <span>{npc.pronouns}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition cursor-pointer"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <p className="text-xs text-slate-200 bg-white/5 p-3 rounded-2xl italic">
          &ldquo;{npc.bio}&rdquo;
        </p>

        {/* Primary Private Social Action */}
        <button
          type="button"
          onClick={() => onAction('private_chat')}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
        >
          <MessageSquareLock size={15} />
          <span>Conversa Privada (Voz &amp; Foto 1x)</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-pink-500 text-[10px] font-bold">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Social Interactions Grid */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAction('hug')}
            className="py-2.5 px-3 rounded-xl bg-rose-500/90 hover:bg-rose-400 text-white text-xs font-extrabold transition cursor-pointer"
          >
            🤗 Abraçar
          </button>
          <button
            type="button"
            onClick={() => onAction('drink')}
            className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer"
          >
            🥃 Brindar Cachaça
          </button>
          <button
            type="button"
            onClick={() => onAction('poke')}
            className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-slate-100 text-xs font-bold transition cursor-pointer"
          >
            👉 Cutucar {pokeCount > 0 ? `(${pokeCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => onAction('friend')}
            disabled={friendStatus === 'pending'}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              friendStatus === 'friends'
                ? 'bg-emerald-600 text-white'
                : friendStatus === 'pending'
                ? 'bg-emerald-500/30 text-emerald-200 cursor-wait'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {friendLabel}
          </button>
          <button
            type="button"
            onClick={() => onAction('match')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
              isMatched ? 'bg-pink-600 text-white' : 'bg-pink-500/85 hover:bg-pink-400 text-white'
            }`}
          >
            {isMatched ? '❤️ Match Feito!' : '❤️ Dar Match'}
          </button>
          <button
            type="button"
            onClick={() => onAction('dance')}
            className="py-2 px-3 rounded-xl bg-purple-500/90 hover:bg-purple-400 text-white text-xs font-bold transition cursor-pointer"
          >
            🪗 Puxar Forró
          </button>
        </div>

        {/* Direct Cartoon Brawl / Aggression Quick Actions */}
        <div className="pt-1 border-t border-white/10 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
            ⚔️ Treta / Agredir
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => onAction('attack_porrete')}
              className="py-2 px-1.5 rounded-xl bg-amber-600/85 hover:bg-amber-500 text-white text-[11px] font-extrabold transition cursor-pointer"
              title="Dar porretada"
            >
              🪵 Porrete
            </button>
            <button
              type="button"
              onClick={() => onAction('attack_soco')}
              className="py-2 px-1.5 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white text-[11px] font-extrabold transition cursor-pointer"
              title="Dar soco"
            >
              👊 Soco
            </button>
            <button
              type="button"
              onClick={() => onAction('attack_chinelo')}
              className="py-2 px-1.5 rounded-xl bg-sky-600/85 hover:bg-sky-500 text-white text-[11px] font-extrabold transition cursor-pointer"
              title="Jogar chinelo"
            >
              🩴 Chinelo
            </button>
            <button
              type="button"
              onClick={() => onAction('attack_bomba')}
              className="py-2 px-1.5 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-[11px] font-extrabold transition cursor-pointer"
              title="Jogar bomba"
            >
              💣 Bomba
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface FittingRoomModalProps {
  avatarConfig: AvatarConfig;
  setAvatarConfig: React.Dispatch<React.SetStateAction<AvatarConfig>>;
  toggleAccessory: (accId: string) => void;
  onClose: () => void;
}

export const FittingRoomModal: React.FC<FittingRoomModalProps> = ({
  avatarConfig,
  setAvatarConfig,
  toggleAccessory,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong max-w-lg w-full max-h-[86vh] overflow-y-auto custom-scroll rounded-3xl p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold flex items-center gap-2">
              <span>🛍️</span>
              <span>Guarda-Roupa &amp; Estilo — Partage</span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Todas as fantasias, roupinhas e montarias liberadas para curtir o rolê!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition cursor-pointer"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <div>
          <label className="text-xs font-bold text-pink-300 block mb-1.5">
            Roupinhas Fofas
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-2">
            {CUTE_OUTFITS.map((ro) => (
              <button
                key={ro.id}
                type="button"
                onClick={() =>
                  setAvatarConfig((a) => ({
                    ...a,
                    cuteOutfit: ro.id,
                    bottomColor: ro.defaultColor,
                  }))
                }
                className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                  (avatarConfig.cuteOutfit || 'none') === ro.id
                    ? 'bg-pink-500 text-white'
                    : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                <span>{ro.emoji}</span>
                <span className="truncate">{ro.label}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-[11px] text-slate-300 font-semibold">Cor da Roupinha:</span>
            {CLOTH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor da roupinha ${c}`}
                onClick={() => setAvatarConfig((a) => ({ ...a, bottomColor: c }))}
                className={`w-6 h-6 rounded-full border border-white/20 transition cursor-pointer ${
                  avatarConfig.bottomColor === c ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-cyan-300 block mb-1.5">
            Fantasias Animais &amp; Nordestinas
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {COSTUMES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setAvatarConfig((a) => ({
                    ...a,
                    costume: c.id,
                    topColor: c.defaultColor,
                    shoeColor: c.shoeColor,
                  }))
                }
                className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                  avatarConfig.costume === c.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                <span>{c.emoji}</span>
                <span className="truncate">{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-purple-300 block mb-1.5">
            Salão de Cabelos &amp; Franjas
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {HAIR_STYLES.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setAvatarConfig((a) => ({ ...a, hairStyle: h.id }))}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                  avatarConfig.hairStyle === h.id
                    ? 'bg-purple-500 text-white'
                    : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HAIR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor do cabelo ${c}`}
                onClick={() => setAvatarConfig((a) => ({ ...a, hairColor: c }))}
                className={`w-6 h-6 rounded-full border border-white/20 cursor-pointer ${
                  avatarConfig.hairColor === c ? 'ring-2 ring-white scale-110' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-300 block mb-1.5">Cor da Fantasia</label>
          <div className="flex flex-wrap gap-2">
            {CLOTH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor da fantasia ${c}`}
                onClick={() => setAvatarConfig((a) => ({ ...a, topColor: c }))}
                className={`w-7 h-7 rounded-full border border-white/20 transition cursor-pointer ${
                  avatarConfig.topColor === c ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-amber-300 block mb-1.5">Montarias &amp; Pets</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {MOUNTS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAvatarConfig((a) => ({ ...a, mount: m.id }))}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  avatarConfig.mount === m.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                {m.emoji} {m.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PETS.map((pet) => (
              <button
                key={pet.id}
                type="button"
                onClick={() => setAvatarConfig((a) => ({ ...a, pet: pet.id }))}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                  avatarConfig.pet === pet.id
                    ? 'bg-pink-500 text-white'
                    : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                {pet.emoji} {pet.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-300 block mb-1.5">Acessórios</label>
          <div className="flex flex-wrap gap-1.5">
            {ACCESSORIES.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => toggleAccessory(acc.id)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  avatarConfig.accessories.includes(acc.id)
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                {acc.emoji} {acc.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:brightness-110 font-bold text-sm transition cursor-pointer"
        >
          Confirmar Novo Visual
        </button>
      </div>
    </div>
  );
};

interface KeyboardHelpModalProps {
  onClose: () => void;
}

export const KeyboardHelpModal: React.FC<KeyboardHelpModalProps> = ({ onClose }) => {
  const shortcuts = [
    { key: 'Enter', desc: 'Abrir bate-papo para digitar • Pressionar de novo envia e volta a andar!' },
    { key: 'Clique em alguém', desc: 'Abraçar, brindar cachaça, cutucar, amizade ou Chat Privado (Voz & Foto 1x)' },
    { key: 'W A S D / Setas', desc: 'Andar ou cavalgar pelas ruas e estradas do RN' },
    { key: 'Shift / Espaço', desc: 'Correr / Pular com seu boneco ou montaria' },
    { key: 'B', desc: 'Abrir o Boteco (Ypióca, Pitú, 51, Café e Comidas Nordestinas)' },
    { key: 'M', desc: 'Trocar montaria (A Pé, Jumento, Cachorro, Gato, Cavalo, Bode)' },
    { key: 'E', desc: 'Entrar ou sair das portas dos locais de Mossoró' },
    { key: '1 a 9', desc: 'Danças e emoções rápidas' },
    { key: 'P', desc: 'Abrir Estúdio de Fotos (Zoom, Desfoque DoF e Filtros Retrô)' },
    { key: 'Z', desc: 'Modo Cinema (oculta a interface para curtir o 3D)' },
    { key: 'Esc', desc: 'Sair do chat ou fechar painéis' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong max-w-md w-full rounded-3xl p-5 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold flex items-center gap-2">
            <Keyboard size={20} className="text-cyan-400" />
            <span>Atalhos do Moscool</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-1.5">
          {shortcuts.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between gap-3 bg-white/5 px-3 py-2 rounded-xl text-xs"
            >
              <kbd className="px-2 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono font-bold whitespace-nowrap shrink-0">
                {s.key}
              </kbd>
              <span className="text-slate-200 text-right">{s.desc}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-pink-500 font-bold text-xs cursor-pointer"
        >
          Entendi, bora conversar!
        </button>
      </div>
    </div>
  );
};
