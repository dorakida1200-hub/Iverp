import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  LogIn,
  LogOut,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ACCESSORIES,
  BIO_PRESETS,
  BODIES,
  CLOTH_COLORS,
  COSTUMES,
  CUTE_OUTFITS,
  FLAGS,
  HAIR_COLORS,
  HAIR_STYLES,
  IDENTITIES,
  MOUNTS,
  OUTFIT_STYLES,
  PETS,
  PRONOUN_PRESETS,
  SKIN_TONES,
} from '../data/gameData';
import type { AvatarConfig, CostumeDef, CreatorTab, EmoteId, PlayerProfile } from '../types';
import { AvatarStudioPreview } from './AvatarStudioPreview';

interface AvatarCreatorScreenProps {
  profile: PlayerProfile;
  setProfile: React.Dispatch<React.SetStateAction<PlayerProfile>>;
  avatarConfig: AvatarConfig;
  setAvatarConfig: React.Dispatch<React.SetStateAction<AvatarConfig>>;
  toggleAccessory: (accId: string) => void;
  hasRewardAura: boolean;
  authReady: boolean;
  authUser: { uid: string; displayName: string | null; email: string | null } | null;
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  onEnterWorld: () => void;
}

const TABS: Array<{ id: CreatorTab; label: string }> = [
  { id: 'fantasia', label: 'Fantasias/Roupas' },
  { id: 'montaria', label: 'Animais' },
  { id: 'corpo', label: 'Cabelo/Corpo' },
  { id: 'identidade', label: 'Perfil' },
];

const PREVIEW_EMOTES: Array<{ id: EmoteId; emoji: string; label: string }> = [
  { id: 'none', emoji: '🙂', label: 'Parado' },
  { id: 'forro', emoji: '🪗', label: 'Forró' },
  { id: 'piseiro', emoji: '🤠', label: 'Piseiro' },
  { id: 'happy', emoji: '😄', label: 'Feliz' },
  { id: 'love', emoji: '😍', label: 'Amor' },
];

export const AvatarCreatorScreen: React.FC<AvatarCreatorScreenProps> = ({
  profile,
  setProfile,
  avatarConfig,
  setAvatarConfig,
  toggleAccessory,
  hasRewardAura,
  authReady,
  authUser,
  authLoading,
  authError,
  onGoogleSignIn,
  onSignOut,
  onEnterWorld,
}) => {
  const [creatorTab, setCreatorTab] = useState<CreatorTab>('fantasia');
  const [previewEmote, setPreviewEmote] = useState<EmoteId>('none');
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedFlag = FLAGS.find((f) => f.id === profile.flag);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCameraStream = useCallback(async () => {
    stopCameraStream();
    setCameraError(null);
    setCapturedPreview(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Câmera não disponível neste navegador. Você pode escolher uma foto da galeria abaixo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Não foi possível acessar a câmera (verifique a permissão). Você pode enviar uma foto da galeria abaixo.'
      );
    }
  }, [stopCameraStream]);

  useEffect(() => {
    if (cameraModalOpen) {
      void startCameraStream();
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [cameraModalOpen, startCameraStream, stopCameraStream]);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    const size = 192;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Centered square crop + horizontal mirror to match live selfie viewfinder
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;

    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    setCapturedPreview(dataUrl);
    stopCameraStream();
  };

  const handleUploadFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 192;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        setCapturedPreview(canvas.toDataURL('image/jpeg', 0.72));
        stopCameraStream();
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmProfilePhoto = () => {
    if (!capturedPreview) return;
    setProfile((prev) => ({ ...prev, photoUrl: capturedPreview }));
    setCameraModalOpen(false);
    setCapturedPreview(null);
  };

  const selectCostume = (c: CostumeDef) => {
    setAvatarConfig((prev) => ({
      ...prev,
      costume: c.id,
      topColor: c.defaultColor,
      shoeColor: c.shoeColor,
    }));
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-cyan-950 via-slate-950 to-indigo-950 text-white flex flex-col lg:flex-row overflow-hidden">
      {/* Left: 3D Studio Preview */}
      <div className="relative flex-1 min-h-[340px] lg:h-screen flex flex-col">
        {/* Brand Header */}
        <div className="absolute top-4 left-4 z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-400 via-orange-500 to-pink-500 flex items-center justify-center shadow-lg shadow-cyan-500/30">
            <Sparkles size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-extrabold tracking-tight leading-none">
              Moscool
            </h1>
            <p className="text-xs text-cyan-300 font-medium mt-0.5">
              Mossoró, Tibau, Grossos, Assú &amp; Sertão 3D
            </p>
          </div>
        </div>

        {/* Top-Right Studio Camera & Account Controls */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          {authUser && (
            <div className="glass-panel px-2.5 py-1.5 rounded-2xl flex items-center gap-2 text-[11px] border border-emerald-400/40">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="font-semibold text-emerald-200 max-w-[120px] truncate hidden sm:inline">
                {authUser.displayName || authUser.email || 'Conectado'}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-slate-300 hover:text-rose-300 transition cursor-pointer"
                title="Sair da conta Google"
                aria-label="Sair da conta Google"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCameraModalOpen(true)}
            className="glass-panel hover:bg-white/20 px-3 py-2 rounded-2xl flex items-center gap-2 text-xs font-extrabold text-white border border-cyan-400/45 shadow-lg transition cursor-pointer"
            title="Capturar foto de perfil com a câmera integrada"
          >
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt="Foto de Perfil"
                className="w-6 h-6 rounded-full object-cover ring-2 ring-cyan-400"
              />
            ) : (
              <Camera size={16} className="text-cyan-300" />
            )}
            <span>{profile.photoUrl ? 'Trocar Foto' : 'Foto de Perfil'}</span>
          </button>
        </div>

        {/* Live Nameplate Preview */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 pointer-events-none flex flex-col items-center">
          <div className="glass-panel px-4 py-1.5 rounded-full flex items-center gap-2 shadow-xl whitespace-nowrap">
            {profile.photoUrl && (
              <img
                src={profile.photoUrl}
                alt={profile.name}
                className="w-6 h-6 rounded-full object-cover ring-2 ring-cyan-400"
              />
            )}
            {selectedFlag?.emoji && <span>{selectedFlag.emoji}</span>}
            <span className="font-bold text-sm">{profile.name || 'Seu Nome'}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-sky-300">
              {profile.pronouns}
            </span>
          </div>
          <span className="text-[11px] text-slate-300 mt-1 bg-slate-950/75 px-2.5 py-0.5 rounded-full max-w-[260px] truncate">
            &ldquo;{profile.bio}&rdquo;
          </span>
        </div>

        {/* Quick Studio Pose/Dance Preview Switcher */}
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 glass-panel p-1 rounded-2xl">
          {PREVIEW_EMOTES.map((pe) => (
            <button
              key={pe.id}
              type="button"
              onClick={() => setPreviewEmote(pe.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                previewEmote === pe.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <span>{pe.emoji}</span>
              <span className="hidden sm:inline">{pe.label}</span>
            </button>
          ))}
        </div>

        <AvatarStudioPreview
          avatarConfig={avatarConfig}
          previewEmote={previewEmote}
          hasRewardAura={hasRewardAura}
        />
      </div>

      {/* Right: Customization Panel */}
      <div className="w-full lg:w-[470px] glass-panel border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col h-[58vh] lg:h-screen shrink-0">
        <div className="p-4 border-b border-white/10">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <UserCheck size={18} className="text-cyan-400" />
            <span>Crie seu Boneco no Moscool</span>
          </h2>
          <div className="grid grid-cols-4 gap-1.5 mt-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCreatorTab(t.id)}
                className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition cursor-pointer whitespace-nowrap truncate ${
                  creatorTab === t.id
                    ? 'bg-gradient-to-r from-cyan-500 to-pink-500 text-white shadow-md'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
          {/* TAB 1: FANTASIAS (ANIMAIS & NORDESTINAS) */}
          {creatorTab === 'fantasia' && (
            <>
              <div>
                <label className="text-xs font-semibold text-cyan-300 block mb-1.5">
                  Fantasias de Animais (Estilo Toy)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {COSTUMES.filter((c) => c.category === 'animais').map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCostume(c)}
                      className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                        avatarConfig.costume === c.id
                          ? 'bg-gradient-to-r from-cyan-500/35 to-pink-500/35 ring-2 ring-cyan-400 text-white'
                          : 'bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-lg">{c.emoji}</span>
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-amber-300 block mb-1.5">
                  Fantasias Nordestinas &amp; Clássicas
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {COSTUMES.filter((c) => c.category !== 'animais').map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCostume(c)}
                      className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                        avatarConfig.costume === c.id
                          ? 'bg-gradient-to-r from-amber-500/35 to-orange-500/35 ring-2 ring-amber-400 text-white'
                          : 'bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-lg">{c.emoji}</span>
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-pink-300 block mb-1.5">
                  Roupinhas Fofas (Combine com qualquer fantasia!)
                </label>
                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  {CUTE_OUTFITS.map((ro) => (
                    <button
                      key={ro.id}
                      type="button"
                      onClick={() =>
                        setAvatarConfig((prev) => ({
                          ...prev,
                          cuteOutfit: ro.id,
                          bottomColor: ro.defaultColor,
                        }))
                      }
                      className={`p-2 rounded-xl text-left transition cursor-pointer ${
                        (avatarConfig.cuteOutfit || 'none') === ro.id
                          ? 'bg-gradient-to-r from-pink-500/35 to-purple-500/35 ring-2 ring-pink-400 text-white'
                          : 'bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-1 font-bold text-xs truncate">
                        <span>{ro.emoji}</span>
                        <span className="truncate">{ro.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-300 truncate mt-0.5">{ro.desc}</div>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span className="text-[11px] text-slate-300 font-semibold mr-1">Cor da Roupinha:</span>
                  {CLOTH_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Cor da roupinha ${c}`}
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, bottomColor: c }))}
                      className={`w-6 h-6 rounded-full border border-white/20 transition cursor-pointer ${
                        avatarConfig.bottomColor === c
                          ? 'ring-2 ring-pink-400 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Cor Principal da Fantasia
                </label>
                <div className="flex flex-wrap gap-2">
                  {CLOTH_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Cor da fantasia ${c}`}
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, topColor: c }))}
                      className={`w-7 h-7 rounded-full border border-white/20 transition cursor-pointer ${
                        avatarConfig.topColor === c
                          ? 'ring-2 ring-amber-400 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Cor dos Tênis Chunky
                </label>
                <div className="flex flex-wrap gap-2">
                  {CLOTH_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Cor dos tênis ${c}`}
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, shoeColor: c }))}
                      className={`w-7 h-7 rounded-full border border-white/20 transition cursor-pointer ${
                        avatarConfig.shoeColor === c
                          ? 'ring-2 ring-cyan-400 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: MONTARIAS & PETS (JUMENTO, CACHORRO, GATO, ETC.) */}
          {creatorTab === 'montaria' && (
            <>
              <div>
                <label className="text-xs font-semibold text-amber-300 block mb-1.5">
                  Transporte de Animais (Montaria para Estradas!)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {MOUNTS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, mount: m.id }))}
                      className={`p-3 rounded-xl text-left transition cursor-pointer ${
                        avatarConfig.mount === m.id
                          ? 'bg-gradient-to-r from-orange-500/35 to-amber-500/35 ring-2 ring-amber-400 text-white'
                          : 'bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs truncate">
                        <span className="text-lg">{m.emoji}</span>
                        <span className="truncate">{m.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-300 mt-0.5">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-cyan-300 block mb-1.5">
                  Pet Companheiro (Anda junto com você!)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PETS.map((pet) => (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, pet: pet.id }))}
                      className={`p-3 rounded-xl text-left transition cursor-pointer ${
                        avatarConfig.pet === pet.id
                          ? 'bg-gradient-to-r from-cyan-500/35 to-sky-500/35 ring-2 ring-cyan-400 text-white'
                          : 'bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-xs">
                        <span className="text-lg">{pet.emoji}</span>
                        <span>{pet.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-300 mt-0.5">{pet.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TAB 3: CORPO, PELE, CABELO & ACESSÓRIOS */}
          {creatorTab === 'corpo' && (
            <>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Expressão Padrão do Rosto
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAvatarConfig((prev) => ({ ...prev, wink: true }))}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                      avatarConfig.wink ? 'bg-pink-500 text-white' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    😉 Piscadinha Fofa
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarConfig((prev) => ({ ...prev, wink: false }))}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                      !avatarConfig.wink ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    😊 Olhos Brilhantes
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Silhueta Chibi
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {BODIES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, body: b.id }))}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        avatarConfig.body === b.id
                          ? 'bg-orange-500 text-white'
                          : 'bg-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Tom de Pele
                </label>
                <div className="flex flex-wrap gap-2">
                  {SKIN_TONES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Tom de pele ${c}`}
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, skin: c }))}
                      className={`w-8 h-8 rounded-full transition cursor-pointer ${
                        avatarConfig.skin === c ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Cabelo / Franja
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {HAIR_STYLES.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, hairStyle: h.id }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        avatarConfig.hairStyle === h.id
                          ? 'bg-pink-500 text-white'
                          : 'bg-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {HAIR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Cor do cabelo ${c}`}
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, hairColor: c }))}
                      className={`w-7 h-7 rounded-full border border-white/15 transition cursor-pointer ${
                        avatarConfig.hairColor === c
                          ? 'ring-2 ring-white scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Detalhe Extra do Look
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {OUTFIT_STYLES.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setAvatarConfig((prev) => ({ ...prev, outfit: o.id }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        avatarConfig.outfit === o.id
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Acessórios Extras
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {ACCESSORIES.map((acc) => {
                    const active = avatarConfig.accessories.includes(acc.id);
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => toggleAccessory(acc.id)}
                        className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-amber-500/30 to-pink-500/30 ring-2 ring-amber-400 text-white'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="text-base">{acc.emoji}</span>
                        <span className="truncate">{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 4: PERFIL & IDENTIDADE */}
          {creatorTab === 'identidade' && (
            <>
              {/* Profile Photo Camera Capture Card */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500/40 to-pink-500/40 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
                  {profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt="Sua foto de perfil"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera size={24} className="text-cyan-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-extrabold text-white">Foto de Perfil no Moscool</div>
                  <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                    Aparece no seu crachá 3D e cartão social para outros jogadores.
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => setCameraModalOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Camera size={14} />
                      <span>{profile.photoUrl ? 'Nova Foto (Câmera)' : 'Tirar Foto com Câmera'}</span>
                    </button>
                    {profile.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setProfile((prev) => ({ ...prev, photoUrl: undefined }))}
                        className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 transition cursor-pointer"
                        title="Remover foto de perfil"
                        aria-label="Remover foto de perfil"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Nome no Moscool
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={profile.name}
                  onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Como quer ser chamado?"
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Identidade / Expressão Livre
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {IDENTITIES.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, identity: id }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        profile.identity === id
                          ? 'bg-pink-500 text-white'
                          : 'bg-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {id}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Pronomes
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {PRONOUN_PRESETS.map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, pronouns: pr }))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                        profile.pronouns === pr
                          ? 'bg-sky-500 text-white'
                          : 'bg-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {pr}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={16}
                  value={profile.pronouns}
                  onChange={(e) => setProfile((prev) => ({ ...prev, pronouns: e.target.value }))}
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Bio Curta
                </label>
                <input
                  type="text"
                  maxLength={42}
                  value={profile.bio}
                  onChange={(e) => setProfile((prev) => ({ ...prev, bio: e.target.value }))}
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-400 mb-2"
                />
                <div className="flex flex-wrap gap-1.5">
                  {BIO_PRESETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, bio: b }))}
                      className="text-[11px] bg-white/5 hover:bg-white/15 px-2.5 py-1 rounded-lg text-slate-300 transition cursor-pointer"
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Crachá / Bandeira Flutuante
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {FLAGS.map((fl) => (
                    <button
                      key={fl.id}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, flag: fl.id }))}
                      className={`px-2.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                        profile.flag === fl.id
                          ? 'bg-white/25 ring-2 ring-amber-400'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <span>{fl.emoji || '🚫'}</span>
                      <span className="truncate">{fl.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          {authError && (
            <div className="text-[11px] text-rose-200 bg-rose-500/15 border border-rose-400/35 rounded-xl px-3 py-2 leading-snug">
              {authError}
            </div>
          )}

          {!authReady ? (
            <div className="w-full py-3.5 rounded-2xl bg-white/10 text-slate-300 text-sm font-bold text-center">
              Conectando sua conta...
            </div>
          ) : !authUser ? (
            <>
              <button
                type="button"
                disabled={authLoading}
                onClick={onGoogleSignIn}
                className="w-full py-3.5 rounded-2xl bg-white text-slate-950 hover:bg-slate-100 disabled:opacity-60 active:scale-[0.99] transition font-display font-extrabold text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn size={18} />
                <span>{authLoading ? 'Entrando com Google...' : 'ENTRAR COM GOOGLE (AO VIVO)'}</span>
              </button>
              <p className="text-[11px] text-slate-300 text-center leading-snug">
                100% pessoas reais online • Entre com Google para aparecer no mapa 3D e conversar ao vivo.
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={onEnterWorld}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-orange-500 to-pink-500 hover:brightness-110 active:scale-[0.99] transition font-display font-extrabold text-base tracking-wide shadow-xl shadow-cyan-500/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>ENTRAR NO MOSCOOL AO VIVO</span>
              <ArrowRight size={20} />
            </button>
          )}
        </div>
      </div>

      {/* INTEGRATED WEBCAM PROFILE PHOTO CAPTURE MODAL */}
      {cameraModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setCameraModalOpen(false)}
        >
          <div
            className="glass-panel-strong max-w-md w-full rounded-3xl p-5 space-y-4 border border-cyan-400/35 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <Camera size={18} className="text-cyan-400" />
                <span>Câmera — Foto de Perfil</span>
              </h3>
              <button
                type="button"
                onClick={() => setCameraModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Fechar câmera"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative aspect-square w-full max-w-[300px] mx-auto rounded-3xl overflow-hidden bg-slate-900 border-2 border-cyan-400/50 flex items-center justify-center">
              {capturedPreview ? (
                <img
                  src={capturedPreview}
                  alt="Prévia capturada"
                  className="w-full h-full object-cover"
                />
              ) : cameraError ? (
                <div className="p-5 text-center space-y-2">
                  <Camera size={32} className="mx-auto text-slate-400" />
                  <p className="text-xs text-amber-200 leading-relaxed">{cameraError}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100"
                  />
                  {/* Circular face framing guide */}
                  <div className="pointer-events-none absolute inset-4 rounded-full border-2 border-dashed border-cyan-300/60" />
                  {!cameraReady && (
                    <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center text-xs text-cyan-200 font-semibold">
                      Ativando câmera...
                    </div>
                  )}
                </>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadFallback}
              className="hidden"
            />

            {capturedPreview ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void startCameraStream()}
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw size={15} />
                  <span>Tirar Outra</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmProfilePhoto}
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Check size={16} />
                  <span>Usar no Perfil</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={!cameraReady}
                  onClick={handleCaptureFrame}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-pink-500 hover:brightness-110 disabled:opacity-40 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <Camera size={18} />
                  <span>Capturar Foto Agora</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Upload size={14} />
                  <span>Ou escolher foto da galeria</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
