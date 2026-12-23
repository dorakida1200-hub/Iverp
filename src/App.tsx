import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  DoorOpen,
  Keyboard,
  MapPin,
  MessageCircle,
  Navigation,
  Sparkles,
  UserPen,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import * as THREE from 'three';
import { soundscape } from './audio/soundscape';
import type { AudioZoneId } from './audio/soundscape';
import { AvatarCreatorScreen } from './components/AvatarCreatorScreen';
import { PhotoStudioModal } from './components/PremiumModals';
import { PrivateChatModal } from './components/PrivateChatModal';
import {
  FittingRoomModal,
  KeyboardHelpModal,
  SocialCardModal,
  type SocialCardAction,
} from './components/WorldModals';
import {
  BOTECO_DRINKS,
  BOTECO_FOODS,
  DRUNK_AUTO_PHRASES,
  getDrunkStage,
  ICEBREAKER_PROMPTS,
  slurDrunkText,
  SOCIAL_STATUSES,
  type BotecoItemDef,
} from './data/botecoData';
import {
  DANCES,
  DEFAULT_AVATAR,
  DEFAULT_PROFILE,
  EMOTIONS,
  FLAGS,
  MOUNTS,
  MUNICIPALITIES,
  NPC_TEMPLATES,
  PETS,
  VENUES,
  WEATHER_MODES,
} from './data/gameData';
import { MultiplayerClient } from './net/multiplayer';
import { animateMount, animatePet, createMountMesh, createPetMesh } from './three/animals';
import {
  animateAvatar,
  applyStudioEnvironment,
  createAvatarMesh,
  disposeObject3D,
  isSoftwareGl,
  ParticleManager,
  scheduleAfterDraw,
} from './three/helpers';
import type { ParticleKind } from './three/helpers';
import { buildInteriorScene, buildStreetScene } from './three/scenes';
import {
  animateWorldAtmosphere,
  syncAtmosphereWeather,
  type WindState,
} from './three/worldAtmosphere';
import type {
  AvatarConfig,
  BubbleData,
  ChatMessage,
  ConsumableId,
  EmoteId,
  EnvironmentData,
  FriendStatus,
  MountId,
  MunicipalityDef,
  MunicipalityId,
  NearbyDoor,
  NpcRuntime,
  NpcTemplate,
  PetId,
  PhotoSnapshot,
  PlayerProfile,
  PrivateMessage,
  RemotePlayerRuntime,
  RemotePlayerState,
  SceneId,
  ScreenMode,
  SeasonalEventState,
  SocialStatusId,
  VenueDef,
  WeatherId,
} from './types';

// Module-scope reusable math helpers (zero GC inside render loop)
const _camDesired = new THREE.Vector3();
const _projectVec = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPt = new THREE.Vector3();
const _mouseVec = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _djOrigin = new THREE.Vector3(0, 0.5, 0);
const _fireworkPos = new THREE.Vector3();

const LED_PALETTE = [0xec4899, 0x8b5cf6, 0x06b6d4, 0x22c55e, 0xfacc15];
const STROBE_PALETTE = [0xffffff, 0x22d3ee, 0xec4899, 0xfacc15, 0xa855f7];
const DANCE_ID_SET = new Set<EmoteId>(DANCES.map((d) => d.id));
const STORAGE_KEY = 'moscool_social_v4';

interface SavedState {
  profile?: PlayerProfile;
  avatarConfig?: Partial<AvatarConfig>;
  friends?: string[];
  matches?: string[];
  socialStatus?: SocialStatusId;
}

function loadSavedState(): SavedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SavedState;
    // Fallback to previous save key so user keeps their avatar/profile
    const legacy = window.localStorage.getItem('moscool_save_v3');
    if (legacy) return JSON.parse(legacy) as SavedState;
    return {};
  } catch {
    return {};
  }
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function createNpcPostcardDataUrl(npcName: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 480, 320);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#7c2d12');
    grad.addColorStop(1, '#f97316');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 480, 320);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(360, 145, 72, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(360, 145);
      ctx.lineTo(360 + Math.cos(a) * 72, 145 + Math.sin(a) * 72);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Outfit, sans-serif';
    ctx.fillText(`Foto de ${npcName} 📸`, 28, 56);
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 17px Outfit, sans-serif';
    ctx.fillText('Estação das Artes • Mossoró, RN 🎡', 28, 88);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '500 15px Outfit, sans-serif';
    ctx.fillText('“Bora resenhar e tomar uma aqui na praça!”', 28, 282);
  }
  return canvas.toDataURL('image/png');
}

function detectMunicipality(x: number, z: number): MunicipalityDef {
  let closest = MUNICIPALITIES[0];
  let bestDist = Infinity;
  for (const m of MUNICIPALITIES) {
    const d = Math.hypot(x - m.pos.x, z - m.pos.z);
    if (d < m.radius && d < bestDist) {
      bestDist = d;
      closest = m;
    }
  }
  if (bestDist < Infinity) return closest;
  for (const m of MUNICIPALITIES) {
    const d = Math.hypot(x - m.pos.x, z - m.pos.z);
    if (d < bestDist) {
      bestDist = d;
      closest = m;
    }
  }
  return closest;
}

interface EngineState {
  scene: THREE.Scene | null;
  camera: THREE.PerspectiveCamera | null;
  renderer: THREE.WebGLRenderer | null;
  hemiLight: THREE.HemisphereLight | null;
  sunLight: THREE.DirectionalLight | null;
  envData: EnvironmentData | null;
  playerGroup: THREE.Group | null;
  playerMesh: THREE.Group | null;
  mountMesh: THREE.Group | null;
  petMesh: THREE.Group | null;
  petPos: THREE.Vector3;
  playerPos: THREE.Vector3;
  playerRotY: number;
  jumpY: number;
  jumpVel: number;
  targetPos: THREE.Vector3 | null;
  clickMarker: THREE.Mesh | null;
  npcs: NpcRuntime[];
  remotePlayers: Map<string, RemotePlayerRuntime>;
  particles: ParticleManager | null;
  fireworkTimer: number;
  stageFireworkTimer: number;
  stageDancersCount: number;
  eventActive: boolean;
  camYaw: number;
  camPitch: number;
  camDist: number;
  keys: Record<string, boolean>;
  lastStreetPos: THREE.Vector3;
  playerSpeech: { text: string; timer: number };
  currentEmote: EmoteId;
  activeMount: MountId;
  activePet: PetId;
  hasDrink: boolean;
  heldItem: ConsumableId;
  heldItemTimer: number;
  drunkLevel: number;
  hiccupTimer: number;
  wind: WindState;
  djMode: boolean;
  profileName: string;
  profileFlag: string;
  profilePhotoUrl?: string;
  socialStatusEmoji: string;
  maxAnisotropy: number;
  dustTimer: number;
}

const QUICK_REACTIONS: Array<{
  emoji: string;
  label: string;
  emote: Exclude<EmoteId, 'none'>;
  particle: ParticleKind;
  bubble: string;
}> = [
  { emoji: '😂', label: 'Rir', emote: 'laugh', particle: 'sparkle', bubble: 'Kkkkkk 😂' },
  { emoji: '❤️', label: 'Amei', emote: 'love', particle: 'heart', bubble: 'Amei! ❤️' },
  { emoji: '🔥', label: 'Fogo', emote: 'party', particle: 'confetti', bubble: 'Tá pegando fogo! 🔥' },
  { emoji: '👏', label: 'Aplaudir', emote: 'happy', particle: 'sparkle', bubble: 'Brabo demais! 👏' },
  { emoji: '🤗', label: 'Abraço', emote: 'hug', particle: 'heart', bubble: 'Vem cá dar um abraço! 🤗' },
];

export default function App() {
  const initialSave = useMemo(() => loadSavedState(), []);

  const [screen, setScreen] = useState<ScreenMode>('creator');
  const [profile, setProfile] = useState<PlayerProfile>(() => ({
    ...DEFAULT_PROFILE,
    ...(initialSave.profile || {}),
  }));
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(() => ({
    ...DEFAULT_AVATAR,
    ...(initialSave.avatarConfig || {}),
  }));

  // World State
  const [currentSceneId, setCurrentSceneId] = useState<SceneId>('street');
  const [currentTownId, setCurrentTownId] = useState<MunicipalityId>('mossoro');
  const [weather, setWeather] = useState<WeatherId>('sun');
  const [transitioning, setTransitioning] = useState<{ label: string; emoji: string } | null>(null);
  const [nearbyDoor, setNearbyDoor] = useState<NearbyDoor | null>(null);
  const [playerEmote, setPlayerEmote] = useState<EmoteId>('none');
  const [hasDrink, setHasDrink] = useState(false);
  const [heldItem, setHeldItem] = useState<ConsumableId>('none');
  const [drunkLevel, setDrunkLevel] = useState<number>(0);
  const [djMode, setDjMode] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Clean Social HUD Panels
  const [showMapMenu, setShowMapMenu] = useState(false);
  const [mapTab, setMapTab] = useState<'towns' | 'venues'>('towns');
  const [dockTab, setDockTab] = useState<'boteco' | 'express' | 'mounts' | 'people'>('boteco');
  const [expressSubTab, setExpressSubTab] = useState<'dances' | 'emotions'>('dances');
  const [botecoSubTab, setBotecoSubTab] = useState<'drinks' | 'foods'>('drinks');
  const [dockOpen, setDockOpen] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);

  // Social Status & Chat Hub (Protagonist!)
  const [socialStatus, setSocialStatus] = useState<SocialStatusId>(
    () => initialSave.socialStatus || 'chat'
  );
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatOpen, setChatOpen] = useState(true);
  const [chatFocused, setChatFocused] = useState(false);
  const [chatChannel, setChatChannel] = useState<'public' | 'private'>('public');
  const [chatLogs, setChatLogs] = useState<Record<SceneId, ChatMessage[]>>({
    street: [
      {
        id: 1,
        sender: 'Moscool',
        text: 'Bem-vindo ao Moscool! Aperte [Enter] para conversar, clique em alguém para chat privado ou abra o Boteco [B] para tomar Ypióca, Pitú ou 51!',
        system: true,
      },
    ],
    estacao: [],
    bar: [],
    partage: [],
    balada: [],
    cafe: [],
  });
  const [bubbles, setBubbles] = useState<BubbleData[]>([]);
  const [selectedNpc, setSelectedNpc] = useState<NpcTemplate | null>(null);
  const [activePrivateNpc, setActivePrivateNpc] = useState<NpcTemplate | null>(null);
  const [friends, setFriends] = useState<string[]>(() => initialSave.friends || []);
  const [pendingFriends, setPendingFriends] = useState<string[]>([]);
  const [pokesByNpc, setPokesByNpc] = useState<Record<string, number>>({});
  const [privateChats, setPrivateChats] = useState<Record<string, PrivateMessage[]>>({});
  const [unreadPrivate, setUnreadPrivate] = useState<Record<string, number>>({});
  const [matches, setMatches] = useState<string[]>(() => initialSave.matches || []);
  const [showFittingRoom, setShowFittingRoom] = useState(false);
  const [remotePeopleList, setRemotePeopleList] = useState<NpcTemplate[]>([]);

  // Pro Photo Studio
  const [photoZoom, setPhotoZoom] = useState<number>(1.0);
  const [photoAlbum, setPhotoAlbum] = useState<PhotoSnapshot[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoSnapshot | null>(null);
  const [showPhotoStudio, setShowPhotoStudio] = useState(false);

  // Multiplayer, Spatial Radio & Seasonal Events
  const [onlineCount, setOnlineCount] = useState(1);
  const [radioOn, setRadioOn] = useState(false);
  const [radioStation, setRadioStation] = useState('Rádio Sertão');
  const [seasonalEvent, setSeasonalEvent] = useState<SeasonalEventState | null>(null);
  const [incomingFriendReq, setIncomingFriendReq] = useState<{ fromId: string; fromName: string } | null>(null);
  const [stageShowDancers, setStageShowDancers] = useState(0);
  const [groupToastBanner, setGroupToastBanner] = useState<{
    drinkLabel: string;
    emoji: string;
    count: number;
  } | null>(null);

  const mpRef = useRef<MultiplayerClient | null>(null);
  const groupToastTimerRef = useRef<number | null>(null);
  const lastCachacaSipAtRef = useRef<number>(0);

  // Persist save to localStorage
  useEffect(() => {
    try {
      const payload: SavedState = {
        profile,
        avatarConfig,
        friends,
        matches,
        socialStatus,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [profile, avatarConfig, friends, matches, socialStatus]);

  // Virtual Joystick State
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const joystickVecRef = useRef({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  // DOM Refs
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const worldMountRef = useRef<HTMLDivElement | null>(null);

  const currentSceneIdRef = useRef<SceneId>(currentSceneId);
  const weatherRef = useRef<WeatherId>(weather);
  const emoteTimeoutRef = useRef<number | null>(null);

  const engineRef = useRef<EngineState>({
    scene: null,
    camera: null,
    renderer: null,
    hemiLight: null,
    sunLight: null,
    envData: null,
    playerGroup: null,
    playerMesh: null,
    mountMesh: null,
    petMesh: null,
    petPos: new THREE.Vector3(1.4, 0, 9.2),
    playerPos: new THREE.Vector3(0, 0, 8),
    playerRotY: Math.PI,
    jumpY: 0,
    jumpVel: 0,
    targetPos: null,
    clickMarker: null,
    npcs: [],
    remotePlayers: new Map(),
    particles: null,
    fireworkTimer: 0,
    stageFireworkTimer: 0,
    stageDancersCount: 0,
    eventActive: false,
    camYaw: 0,
    camPitch: 0.45,
    camDist: 10.5,
    keys: {},
    lastStreetPos: new THREE.Vector3(0, 0, 8),
    playerSpeech: { text: '', timer: 0 },
    currentEmote: 'none',
    activeMount: avatarConfig.mount,
    activePet: avatarConfig.pet,
    hasDrink: false,
    heldItem: 'none',
    heldItemTimer: 0,
    drunkLevel: 0,
    hiccupTimer: 6,
    wind: { x: 0.3, z: 0.1, strength: 0.25, angle: 0.3, gust: 0 },
    djMode: false,
    profileName: profile.name,
    profileFlag: profile.flag,
    profilePhotoUrl: profile.photoUrl,
    socialStatusEmoji: '💬',
    maxAnisotropy: 4,
    dustTimer: 0,
  });

  const currentVenue = useMemo(
    () => VENUES.find((v) => v.id === currentSceneId) || null,
    [currentSceneId]
  );

  const currentTown = useMemo(
    () => MUNICIPALITIES.find((m) => m.id === currentTownId) || MUNICIPALITIES[0],
    [currentTownId]
  );

  const activeStatusDef = useMemo(
    () => SOCIAL_STATUSES.find((s) => s.id === socialStatus) || SOCIAL_STATUSES[0],
    [socialStatus]
  );

  const drunkStage = useMemo(() => getDrunkStage(drunkLevel), [drunkLevel]);

  const totalUnreadPrivate = useMemo(
    () => Object.values(unreadPrivate).reduce((acc, v) => acc + v, 0),
    [unreadPrivate]
  );

  useEffect(() => {
    currentSceneIdRef.current = currentSceneId;
  }, [currentSceneId]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  const activeMessages = chatLogs[currentSceneId] || [];
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeMessages.length, currentSceneId, chatChannel]);

  const toggleAccessory = useCallback((accId: string) => {
    setAvatarConfig((prev) => {
      const exists = prev.accessories.includes(accId);
      return {
        ...prev,
        accessories: exists
          ? prev.accessories.filter((a) => a !== accId)
          : [...prev.accessories, accId],
      };
    });
  }, []);

  const addChatMessage = useCallback(
    (roomId: SceneId, sender: string, text: string, system = false) => {
      setChatLogs((prev) => ({
        ...prev,
        [roomId]: [
          ...(prev[roomId] || []).slice(-45),
          { id: Date.now() + Math.random(), sender, text, system },
        ],
      }));
    },
    []
  );

  const selectMount = useCallback((mountId: MountId) => {
    const def = MOUNTS.find((m) => m.id === mountId);
    setAvatarConfig((prev) => ({ ...prev, mount: mountId }));
    const eng = engineRef.current;
    if (eng.particles && mountId !== 'none') {
      eng.particles.spawnBurst(eng.playerPos, 'sparkle', 14);
    }
    if (def) {
      eng.playerSpeech = {
        text: mountId === 'none' ? 'Vou a pé agora! 🚶' : `Montei no ${def.label}! ${def.emoji}`,
        timer: 2.5,
      };
    }
  }, []);

  const selectPet = useCallback((petId: PetId) => {
    setAvatarConfig((prev) => ({ ...prev, pet: petId }));
    const eng = engineRef.current;
    if (eng.particles && petId !== 'none') {
      eng.particles.spawnBurst(eng.petPos, 'heart', 10);
    }
  }, []);

  // =========================================================================
  // BOTECO: COMER & BEBER (YPIÓCA, PITÚ, 51, CAFÉ, COMIDAS) + BRINDE COLETIVO
  // =========================================================================
  const triggerGroupToastCelebration = useCallback(
    (drink: BotecoItemDef, positions: THREE.Vector3[], participantCount: number) => {
      const eng = engineRef.current;
      soundscape.playToastClinkSfx(participantCount);

      // Raise bottle high in celebratory toast animation, then gulp!
      setPlayerEmote('toast');
      if (emoteTimeoutRef.current) window.clearTimeout(emoteTimeoutRef.current);
      emoteTimeoutRef.current = window.setTimeout(() => {
        setPlayerEmote((cur) => (cur === 'toast' ? 'drink_gulp' : cur));
        emoteTimeoutRef.current = window.setTimeout(() => {
          setPlayerEmote((cur) => (cur === 'drink_gulp' ? 'none' : cur));
        }, 1450);
      }, 1500);

      // Shimmering golden particles on every avatar + midpoint clink burst!
      const midpoint = new THREE.Vector3();
      positions.forEach((p) => {
        midpoint.add(p);
        eng.particles?.spawnBurst(p, 'toast_glint', 18);
        eng.particles?.spawnBurst(p, 'sparkle', 8);
      });
      if (positions.length > 0) {
        midpoint.divideScalar(positions.length);
        eng.particles?.spawnBurst(midpoint, 'toast_glint', 26);
        eng.particles?.spawnBurst(midpoint, 'confetti', 14);
      }

      setGroupToastBanner({
        drinkLabel: drink.shortLabel,
        emoji: drink.emoji,
        count: participantCount,
      });
      if (groupToastTimerRef.current) window.clearTimeout(groupToastTimerRef.current);
      groupToastTimerRef.current = window.setTimeout(() => {
        setGroupToastBanner(null);
      }, 3600);
    },
    []
  );

  const consumeBotecoItem = useCallback(
    (item: BotecoItemDef, suppressAutoGroupToast = false) => {
      const eng = engineRef.current;
      const nextDrunk = Math.max(0, Math.min(100, Math.round(eng.drunkLevel + item.drunkDelta)));
      eng.drunkLevel = nextDrunk;
      setDrunkLevel(nextDrunk);

      eng.heldItem = item.id;
      eng.heldItemTimer = 22;
      setHeldItem(item.id);
      setHasDrink(item.kind === 'drink');

      const animEmote: EmoteId = item.kind === 'drink' ? 'drink_gulp' : 'eat';
      setPlayerEmote(animEmote);
      if (emoteTimeoutRef.current) window.clearTimeout(emoteTimeoutRef.current);
      emoteTimeoutRef.current = window.setTimeout(() => {
        setPlayerEmote((cur) => (cur === animEmote ? 'none' : cur));
      }, 2600);

      const line = item.speechLines[Math.floor(Math.random() * item.speechLines.length)];
      const spokenLine = slurDrunkText(line, nextDrunk);
      eng.playerSpeech = { text: spokenLine, timer: 4.0 };

      const isCachaca = item.id === 'ypioca' || item.id === 'pitu' || item.id === 'c51';
      if (isCachaca) {
        lastCachacaSipAtRef.current = Date.now();
      }

      if (item.drunkDelta > 0) {
        // Check if multiple avatars (real players or nearby buddies in the Boteco/plaza) are drinking cachaça simultaneously!
        const toastPositions: THREE.Vector3[] = [eng.playerPos.clone()];
        const toastRadius = currentSceneIdRef.current === 'bar' ? 18 : 11.5;

        if (!suppressAutoGroupToast && isCachaca) {
          eng.remotePlayers.forEach((rp) => {
            if (
              rp.pos.distanceTo(eng.playerPos) < toastRadius &&
              (rp.hasDrink || rp.emote === 'toast' || rp.emote === 'drink_gulp')
            ) {
              toastPositions.push(rp.pos.clone());
            }
          });

          const nearbyNpcs = eng.npcs.filter((n) => n.pos.distanceTo(eng.playerPos) < toastRadius);
          nearbyNpcs.slice(0, 4).forEach((n) => {
            n.hasDrink = true;
            n.heldItem = item.id;
            n.emote = 'toast';
            n.speechText = `TIM-TIM!! Saúde na ${item.shortLabel}! 🥃✨`;
            n.speechTimer = 4.0;
            toastPositions.push(n.pos.clone());
            window.setTimeout(() => {
              n.emote = 'drink_gulp';
            }, 1450);
            window.setTimeout(() => {
              n.emote = 'none';
            }, 3000);
          });
        }

        const stage = getDrunkStage(nextDrunk);
        if (toastPositions.length >= 2) {
          triggerGroupToastCelebration(item, toastPositions, toastPositions.length);
          eng.playerSpeech = {
            text: slurDrunkText(`TIM-TIM!! Brinde de ${item.shortLabel} com a galera! 🥃✨`, nextDrunk),
            timer: 4.2,
          };
          addChatMessage(
            currentSceneIdRef.current,
            'Brinde no Boteco',
            `🥃✨ Brinde coletivo de ${item.label}! ${toastPositions.length} pessoas levantaram a dose juntas! Tim-tim!`,
            true
          );
        } else {
          soundscape.playPokeSfx();
          eng.particles?.spawnBurst(eng.playerPos, nextDrunk >= 55 ? 'hiccup' : 'sparkle', 14);
          addChatMessage(
            currentSceneIdRef.current,
            profile.name || 'Você',
            `${item.emoji} Tomou uma dose de ${item.label}! ${nextDrunk >= 58 ? `(${stage.emoji} ${stage.label} ${nextDrunk}%)` : ''}`
          );
        }

        mpRef.current?.sendChat(`${item.emoji} Tomou uma dose de ${item.shortLabel}!`);

        if (nextDrunk >= 85) {
          window.setTimeout(() => {
            const msg = '*hic!* Eita que tomei todas e o mundo tá girandooo! 🥴🥃';
            eng.playerSpeech = { text: msg, timer: 4.5 };
            addChatMessage(
              currentSceneIdRef.current,
              'Boteco',
              `🥴 ${profile.name || 'Você'} tomou todas de cachaça e ficou embriagado! Tome ☕ Café ou 🥥 Água de Coco para melhorar.`,
              true
            );
          }, 1100);
        }
      } else {
        soundscape.playCoinSfx();
        eng.particles?.spawnBurst(eng.playerPos, 'sparkle', 14);
        addChatMessage(
          currentSceneIdRef.current,
          profile.name || 'Você',
          `${item.emoji} ${item.kind === 'food' ? 'Comeu' : 'Tomou'} ${item.label}!`
        );
      }
    },
    [addChatMessage, profile.name, triggerGroupToastCelebration]
  );

  const buyRoundForEveryone = useCallback(
    (drinkId: 'ypioca' | 'pitu' | 'c51') => {
      const drink = BOTECO_DRINKS.find((d) => d.id === drinkId);
      if (!drink) return;
      const eng = engineRef.current;
      consumeBotecoItem(drink, true);

      const toastPositions: THREE.Vector3[] = [eng.playerPos.clone()];
      eng.npcs.forEach((n) => {
        if (n.pos.distanceTo(eng.playerPos) < 24) {
          n.hasDrink = true;
          n.heldItem = drink.id;
          n.emote = 'toast';
          n.speechText = `TIM-TIM! Valeu pela rodada de ${drink.shortLabel}! 🥃✨`;
          n.speechTimer = 4.4;
          toastPositions.push(n.pos.clone());
          window.setTimeout(() => {
            n.emote = 'drink_gulp';
          }, 1450);
          window.setTimeout(() => {
            n.emote = 'none';
          }, 3100);
        }
      });

      eng.remotePlayers.forEach((rp) => {
        if (rp.pos.distanceTo(eng.playerPos) < 24) {
          toastPositions.push(rp.pos.clone());
        }
      });

      triggerGroupToastCelebration(drink, toastPositions, Math.max(2, toastPositions.length));
      eng.playerSpeech = {
        text: `TIM-TIM!! Rodada de ${drink.shortLabel} pra todo mundo! 🥃✨`,
        timer: 4.4,
      };

      addChatMessage(
        currentSceneIdRef.current,
        'Brinde no Boteco',
        `🥃✨ ${profile.name || 'Você'} pagou uma rodada de ${drink.label} (${Math.max(2, toastPositions.length)} brindando juntos)! Tim-tim!`,
        true
      );
      mpRef.current?.sendChat(`🥃 Paguei uma rodada de ${drink.label} pra galera! Tim-tim!!`);
    },
    [addChatMessage, consumeBotecoItem, profile.name, triggerGroupToastCelebration]
  );

  // Remote Multiplayer 3D Avatar Spawner / Updater
  const syncRemotePeopleList = useCallback(() => {
    const list: NpcTemplate[] = [];
    engineRef.current.remotePlayers.forEach((rp) => {
      list.push({
        id: rp.id,
        name: rp.profile.name || 'Jogador',
        identity: rp.profile.identity || 'Livre',
        pronouns: rp.profile.pronouns || 'Elu/Delu',
        flag: rp.profile.flag || 'nordeste',
        bio: rp.profile.bio || 'Jogador conectado no Moscool!',
        avatar: rp.avatar,
        phrases: [],
        photoUrl: rp.profile.photoUrl,
      });
    });
    setRemotePeopleList(list);
  }, []);

  const upsertRemotePlayerMesh = useCallback(
    (rp: RemotePlayerState) => {
      const eng = engineRef.current;
      if (!eng.scene) return;
      const existing = eng.remotePlayers.get(rp.id);
      if (existing) {
        eng.scene.remove(existing.mesh);
        disposeObject3D(existing.mesh);
        if (existing.petMesh) {
          eng.scene.remove(existing.petMesh);
          disposeObject3D(existing.petMesh);
        }
      }

      const group = new THREE.Group();
      const allowMount =
        currentSceneIdRef.current === 'street' && rp.avatar?.mount && rp.avatar.mount !== 'none';
      const mountDef = MOUNTS.find((m) => m.id === rp.avatar?.mount);
      let mMesh: THREE.Group | null = null;
      if (allowMount && rp.avatar.mount !== 'none') {
        mMesh = createMountMesh(rp.avatar.mount);
        group.add(mMesh);
      }

      const avMesh = createAvatarMesh({ ...DEFAULT_AVATAR, ...(rp.avatar || {}) }, false);
      avMesh.position.y = allowMount && mountDef ? mountDef.seatHeight : 0;
      group.add(avMesh);
      group.position.set(rp.x, 0, rp.z);
      group.rotation.y = rp.rotY || 0;
      group.userData.remotePlayerId = rp.id;
      group.userData.avatarMesh = avMesh;
      eng.scene.add(group);

      let pMesh: THREE.Group | null = null;
      if (rp.avatar?.pet && rp.avatar.pet !== 'none') {
        pMesh = createPetMesh(rp.avatar.pet);
        pMesh.position.set(rp.x + 1.2, 0, rp.z + 1.2);
        eng.scene.add(pMesh);
      }

      eng.remotePlayers.set(rp.id, {
        id: rp.id,
        profile: { ...DEFAULT_PROFILE, ...(rp.profile || {}) },
        avatar: { ...DEFAULT_AVATAR, ...(rp.avatar || {}) },
        mesh: group,
        mountMesh: mMesh,
        petMesh: pMesh,
        pos: existing ? existing.pos.clone() : new THREE.Vector3(rp.x, 0, rp.z),
        targetPos: new THREE.Vector3(rp.x, 0, rp.z),
        rotY: rp.rotY || 0,
        targetRotY: rp.rotY || 0,
        emote: rp.emote || 'none',
        hasDrink: Boolean(rp.hasDrink),
        isMoving: Boolean(rp.isMoving),
        isSprinting: Boolean(rp.isSprinting),
        speechText: existing?.speechText || '',
        speechTimer: existing?.speechTimer || 0,
      });
      syncRemotePeopleList();
    },
    [syncRemotePeopleList]
  );

  const removeRemotePlayerMesh = useCallback(
    (id: string) => {
      const eng = engineRef.current;
      const existing = eng.remotePlayers.get(id);
      if (!existing) return;
      eng.scene?.remove(existing.mesh);
      disposeObject3D(existing.mesh);
      if (existing.petMesh) {
        eng.scene?.remove(existing.petMesh);
        disposeObject3D(existing.petMesh);
      }
      eng.remotePlayers.delete(id);
      syncRemotePeopleList();
    },
    [syncRemotePeopleList]
  );

  const clearAllRemotePlayers = useCallback(() => {
    const eng = engineRef.current;
    eng.remotePlayers.forEach((rp) => {
      eng.scene?.remove(rp.mesh);
      disposeObject3D(rp.mesh);
      if (rp.petMesh) {
        eng.scene?.remove(rp.petMesh);
        disposeObject3D(rp.petMesh);
      }
    });
    eng.remotePlayers.clear();
    setRemotePeopleList([]);
  }, []);

  const remoteToCardTemplate = useCallback((rp: RemotePlayerRuntime): NpcTemplate => {
    return {
      id: rp.id,
      name: rp.profile.name || 'Jogador',
      identity: rp.profile.identity || 'Livre',
      pronouns: rp.profile.pronouns || 'Elu/Delu',
      flag: rp.profile.flag || 'nordeste',
      bio: rp.profile.bio || 'Jogador real conectado no Moscool!',
      avatar: rp.avatar,
      phrases: [],
      photoUrl: rp.profile.photoUrl,
    };
  }, []);

  const triggerEmote = useCallback((emoteId: Exclude<EmoteId, 'none'>) => {
    setPlayerEmote((prev) => {
      const next = prev === emoteId ? 'none' : emoteId;
      if (next !== 'none') {
        const eng = engineRef.current;
        const burstMap: Partial<Record<Exclude<EmoteId, 'none'>, ParticleKind>> = {
          kiss: 'heart',
          love: 'heart',
          hug: 'heart',
          cry: 'tear',
          sad: 'tear',
          angry: 'angry',
          sleepy: 'sleep',
          party: 'confetti',
          toast: 'confetti',
          happy: 'sparkle',
          forro: 'music',
          piseiro: 'music',
          quadrilha: 'confetti',
          brega_funk: 'neon',
          samba: 'music',
          disco: 'neon',
        };
        const kind = burstMap[emoteId];
        if (kind) {
          eng.particles?.spawnBurst(eng.playerPos, kind, kind === 'confetti' ? 20 : 14);
        }
        if (emoteId === 'toast' || emoteId === 'party') {
          setHasDrink(true);
        }
        if (
          currentSceneIdRef.current === 'estacao' &&
          DANCE_ID_SET.has(emoteId) &&
          Math.abs(eng.playerPos.x) < 10.5 &&
          eng.playerPos.z < -5.5
        ) {
          mpRef.current?.sendSyncDance(emoteId);
          eng.npcs.slice(0, 3).forEach((n, idx) => {
            n.emote = emoteId;
            if (n.pos.z > -8) {
              n.pos.set((idx - 1) * 3.1, 1.0, -14.0);
              n.mesh.rotation.y = 0;
            }
          });
        }
      }
      return next;
    });
  }, []);

  const triggerIcebreaker = useCallback(() => {
    const prompt = ICEBREAKER_PROMPTS[Math.floor(Math.random() * ICEBREAKER_PROMPTS.length)];
    const eng = engineRef.current;
    eng.playerSpeech = { text: prompt, timer: 5.5 };
    addChatMessage(currentSceneIdRef.current, profile.name || 'Você', prompt);
    mpRef.current?.sendChat(prompt);
    eng.particles?.spawnBurst(eng.playerPos, 'sparkle', 14);

    // Nearby NPC jumps into the conversation!
    const nearbyNpc = eng.npcs.find((n) => n.pos.distanceTo(eng.playerPos) < 18);
    if (nearbyNpc) {
      const replies = [
        'Eita pergunta boa! Eu voto na Pitú bem gelada e forró até de manhã! 🦞🪗',
        'Com certeza cuscuz com ovo e queijo coalho! Não tem erro! 🌽💛',
        'Bora todo mundo pra Estação das Artes curtir um piseiro agora! 🎶',
        'Amei esse papo! Puxa uma cadeira e vem resenhar aqui! 💬✨',
      ];
      window.setTimeout(() => {
        const ans = replies[Math.floor(Math.random() * replies.length)];
        nearbyNpc.speechText = ans;
        nearbyNpc.speechTimer = 4.6;
        addChatMessage(currentSceneIdRef.current, nearbyNpc.template.name, ans);
      }, 1050);
    }
  }, [addChatMessage, profile.name]);

  // Lighting helper
  const applyLightingForScene = useCallback((sceneId: SceneId, wId: WeatherId) => {
    const eng = engineRef.current;
    if (!eng.scene) return;
    const wCfg = WEATHER_MODES[wId];

    if (sceneId === 'street') {
      eng.scene.background = new THREE.Color(wCfg.sky);
      eng.scene.fog = new THREE.FogExp2(wCfg.fog, 0.0042);
      if (eng.hemiLight) {
        eng.hemiLight.color.setHex(wCfg.ambient);
        eng.hemiLight.groundColor.setHex(wCfg.groundFill);
        eng.hemiLight.intensity = wCfg.ambientInt;
      }
      if (eng.sunLight) {
        eng.sunLight.color.setHex(wCfg.sunColor);
        eng.sunLight.intensity = wCfg.sunInt;
        eng.sunLight.position.set(...wCfg.sunPos);
      }
      if (eng.envData?.lamps) {
        eng.envData.lamps.forEach((l) => {
          l.intensity = wCfg.night ? 1.8 : 0;
        });
      }
      if (eng.envData?.atmosphere) {
        syncAtmosphereWeather(eng.envData.atmosphere, wId);
      }
    } else {
      const bg = eng.envData?.bgColor ?? 0x0f172a;
      const fogColor = eng.envData?.fogColor ?? bg;
      eng.scene.background = new THREE.Color(bg);
      eng.scene.fog = new THREE.FogExp2(fogColor, eng.envData?.fogDensity ?? 0.008);
      if (eng.hemiLight) {
        eng.hemiLight.color.setHex(sceneId === 'partage' ? 0xf8fafc : 0xe2e8f0);
        eng.hemiLight.groundColor.setHex(0x1e293b);
        eng.hemiLight.intensity = sceneId === 'balada' ? 0.55 : sceneId === 'partage' ? 1.05 : 0.8;
      }
      if (eng.sunLight) {
        eng.sunLight.color.setHex(sceneId === 'balada' ? 0xc084fc : 0xfff5e4);
        eng.sunLight.intensity = sceneId === 'balada' ? 0.58 : 0.92;
        eng.sunLight.position.set(12, 22, 16);
      }
    }
  }, []);

  // Rebuild 3D player group (avatar + optional mount) and pet
  const rebuildPlayerAndPet = useCallback((cfg: AvatarConfig, sceneId: SceneId) => {
    const eng = engineRef.current;
    if (!eng.scene) return;

    if (eng.playerGroup) {
      eng.scene.remove(eng.playerGroup);
      disposeObject3D(eng.playerGroup);
    }
    if (eng.petMesh) {
      eng.scene.remove(eng.petMesh);
      disposeObject3D(eng.petMesh);
      eng.petMesh = null;
    }

    const group = new THREE.Group();
    const allowMount = sceneId === 'street' && cfg.mount !== 'none';
    const mountDef = MOUNTS.find((m) => m.id === cfg.mount);

    let mMesh: THREE.Group | null = null;
    if (allowMount && cfg.mount !== 'none') {
      mMesh = createMountMesh(cfg.mount);
      group.add(mMesh);
    }

    const avMesh = createAvatarMesh(cfg, false);
    avMesh.position.y = allowMount && mountDef ? mountDef.seatHeight : 0;
    group.add(avMesh);

    group.position.copy(eng.playerPos);
    group.rotation.y = eng.playerRotY;
    eng.scene.add(group);

    eng.playerGroup = group;
    eng.playerMesh = avMesh;
    eng.mountMesh = mMesh;

    if (cfg.pet !== 'none') {
      const pMesh = createPetMesh(cfg.pet);
      eng.petPos.set(eng.playerPos.x + 1.4, 0, eng.playerPos.z + 1.2);
      pMesh.position.copy(eng.petPos);
      eng.scene.add(pMesh);
      eng.petMesh = pMesh;
    }
  }, []);

  // Spawn NPCs
  const spawnNpcsForScene = useCallback((scene: THREE.Scene, targetId: SceneId): NpcRuntime[] => {
    const list =
      targetId === 'street'
        ? NPC_TEMPLATES
        : [...NPC_TEMPLATES].sort(() => 0.5 - Math.random()).slice(0, 6);

    return list.map((tpl, idx) => {
      const mesh = createAvatarMesh(tpl.avatar, false);
      let homeX = 0;
      let homeZ = 0;
      let roamRadius = 12;

      if (targetId === 'street') {
        const town =
          MUNICIPALITIES.find((m) => m.id === (tpl.homeTown || 'mossoro')) || MUNICIPALITIES[0];
        homeX = town.pos.x;
        homeZ = town.pos.z;
        roamRadius = town.id === 'mossoro' ? 18 : 13;
      } else {
        homeX = 0;
        homeZ = 0;
        roamRadius = 9;
      }

      let nx = homeX + (Math.random() - 0.5) * roamRadius * 1.4;
      let nz = homeZ + (Math.random() - 0.5) * roamRadius * 1.4;
      if (targetId === 'street' && Math.abs(nx) < 4 && Math.abs(nz) < 4) nx += 6;

      mesh.position.set(nx, 0, nz);
      mesh.userData.npcId = tpl.id;
      scene.add(mesh);

      const defaultEmote: EmoteId =
        targetId === 'balada' && idx % 2 === 0
          ? 'disco'
          : targetId === 'estacao' && idx % 2 === 0
          ? 'forro'
          : 'none';

      return {
        template: tpl,
        mesh,
        pos: new THREE.Vector3(nx, 0, nz),
        homePos: new THREE.Vector3(homeX, 0, homeZ),
        roamRadius,
        target: null,
        waitTimer: 1 + Math.random() * 3,
        emote: defaultEmote,
        hasDrink: targetId === 'bar' && idx % 2 === 0,
        speechText: '',
        speechTimer: 2 + Math.random() * 5,
      };
    });
  }, []);

  // =========================================================================
  // SCENE SWITCHER (STREET <-> INTERIORS)
  // =========================================================================
  const switchScene = useCallback(
    (targetId: SceneId, teleportPos?: { x: number; z: number; label: string; emoji: string }) => {
      const eng = engineRef.current;
      if (!eng.scene) return;

      const targetVenue = VENUES.find((v) => v.id === targetId);
      const leavingVenue = VENUES.find((v) => v.id === currentSceneIdRef.current);

      setShowMapMenu(false);
      setTransitioning({
        label: teleportPos
          ? `Indo para ${teleportPos.label}...`
          : targetId === 'street'
          ? 'Saindo para a Praça de Mossoró...'
          : `Entrando em ${targetVenue?.shortName}...`,
        emoji: teleportPos
          ? teleportPos.emoji
          : targetId === 'street'
          ? '🌴'
          : targetVenue?.emoji || '🚪',
      });

      window.setTimeout(() => {
        if (!eng.scene) return;

        if (eng.envData?.root) {
          eng.scene.remove(eng.envData.root);
          disposeObject3D(eng.envData.root);
        }
        eng.npcs.forEach((n) => {
          eng.scene?.remove(n.mesh);
          disposeObject3D(n.mesh);
        });
        eng.npcs = [];
        eng.particles?.clear();
        eng.targetPos = null;
        if (eng.clickMarker) eng.clickMarker.visible = false;

        if (targetId === 'street') {
          eng.envData = buildStreetScene(eng.scene, eng.maxAnisotropy);
          if (teleportPos) {
            eng.playerPos.set(teleportPos.x, 0, teleportPos.z);
            eng.playerRotY = Math.PI;
          } else if (leavingVenue) {
            eng.playerPos.set(leavingVenue.spawnOutside.x, 0, leavingVenue.spawnOutside.z);
            eng.playerRotY = leavingVenue.pos.z < 0 ? 0 : Math.PI;
          } else {
            eng.playerPos.copy(eng.lastStreetPos);
          }
        } else if (targetVenue) {
          eng.lastStreetPos.copy(eng.playerPos);
          eng.envData = buildInteriorScene(targetId, eng.scene, eng.maxAnisotropy);
          eng.playerPos.set(targetVenue.spawnInside.x, 0, targetVenue.spawnInside.z);
          eng.playerRotY = Math.PI;
        }

        eng.npcs = spawnNpcsForScene(eng.scene, targetId);
        clearAllRemotePlayers();
        rebuildPlayerAndPet(avatarConfig, targetId);
        applyLightingForScene(targetId, weatherRef.current);
        mpRef.current?.sendRoomChange(targetId, eng.playerPos.x, eng.playerPos.z);

        setCurrentSceneId(targetId);
        setPlayerEmote('none');
        setDjMode(false);
        setShowFittingRoom(false);
        setSelectedNpc(null);

        window.setTimeout(() => setTransitioning(null), 240);
      }, 200);
    },
    [
      applyLightingForScene,
      avatarConfig,
      clearAllRemotePlayers,
      rebuildPlayerAndPet,
      spawnNpcsForScene,
    ]
  );

  // =========================================================================
  // INITIALIZE 3D WORLD ENGINE
  // =========================================================================
  useEffect(() => {
    if (screen !== 'world') return;
    const container = worldMountRef.current;
    if (!container) return;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const wCfg = WEATHER_MODES[weatherRef.current];
    scene.background = new THREE.Color(wCfg.sky);
    scene.fog = new THREE.FogExp2(wCfg.fog, 0.0042);

    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 280);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const envTex = applyStudioEnvironment(scene, renderer);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const hemi = new THREE.HemisphereLight(wCfg.ambient, wCfg.groundFill, wCfg.ambientInt);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(wCfg.sunColor, wCfg.sunInt);
    sun.position.set(...wCfg.sunPos);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 180;
    const d = 56;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const eng = engineRef.current;
    eng.scene = scene;
    eng.camera = camera;
    eng.renderer = renderer;
    eng.hemiLight = hemi;
    eng.sunLight = sun;
    eng.maxAnisotropy = maxAniso;
    eng.particles = new ParticleManager(scene);

    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.46, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.06;
    marker.visible = false;
    scene.add(marker);
    eng.clickMarker = marker;

    eng.playerPos.set(0, 0, 8);
    eng.playerRotY = Math.PI;
    eng.envData = buildStreetScene(scene, maxAniso);
    setCurrentSceneId('street');
    setCurrentTownId('mossoro');
    applyLightingForScene('street', weatherRef.current);
    rebuildPlayerAndPet(avatarConfig, 'street');
    eng.npcs = spawnNpcsForScene(scene, 'street');

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Keyboard Controls
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isTyping = activeEl?.tagName === 'INPUT' || activeEl?.tagName === 'TEXTAREA';

      if (e.key === 'Escape') {
        if (isTyping && activeEl instanceof HTMLElement) {
          activeEl.blur();
        }
        setSelectedNpc(null);
        setActivePrivateNpc(null);
        setShowFittingRoom(false);
        setShowKeyboardHelp(false);
        setShowPhotoStudio(false);
        setShowMapMenu(false);
        setShowStatusPicker(false);
        setCinemaMode(false);
        return;
      }

      if (e.key === 'Enter' && !isTyping) {
        e.preventDefault();
        eng.keys = {};
        setChatOpen(true);
        setChatChannel('public');
        window.setTimeout(() => {
          chatInputRef.current?.focus();
        }, 0);
        return;
      }

      if (isTyping) return;

      const k = e.key.toLowerCase();
      eng.keys[k] = true;

      if (k === ' ') {
        e.preventDefault();
        if (eng.jumpY <= 0.01) {
          eng.jumpVel = 6.2;
          soundscape.playJumpSfx();
        }
      } else if (k === 'e') {
        window.dispatchEvent(new CustomEvent('moscool-press-e'));
      } else if (k === 'm') {
        window.dispatchEvent(new CustomEvent('moscool-cycle-mount'));
      } else if (k === 'b') {
        setDockTab('boteco');
        setDockOpen((o) => !o);
      } else if (k === 'p') {
        window.dispatchEvent(new CustomEvent('moscool-snap-photo'));
      } else if (k === 'z') {
        setCinemaMode((prev) => !prev);
      } else if (k === 'c') {
        eng.camDist = eng.camDist < 9 ? 11.5 : eng.camDist < 15 ? 17.5 : 7.5;
      } else if (k === 'h') {
        setShowKeyboardHelp((prev) => !prev);
      } else if (k >= '1' && k <= '9') {
        const idx = Number(k) - 1;
        const quickList: Array<Exclude<EmoteId, 'none'>> = [
          'forro',
          'piseiro',
          'quadrilha',
          'brega_funk',
          'samba',
          'breakdance',
          'happy',
          'love',
          'laugh',
        ];
        if (quickList[idx]) {
          window.dispatchEvent(new CustomEvent('moscool-emote', { detail: quickList[idx] }));
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      eng.keys[e.key.toLowerCase()] = false;
    };
    const onBlurWindow = () => {
      eng.keys = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurWindow);

    // Mouse/Touch Camera Drag & Click Raycast
    let isDragging = false;
    let dragDist = 0;
    let lastMX = 0;
    let lastMY = 0;

    const getClientXY = (e: MouseEvent | TouchEvent): [number, number] => {
      if ('touches' in e && e.touches.length > 0) {
        return [e.touches[0].clientX, e.touches[0].clientY];
      }
      if ('changedTouches' in e && e.changedTouches.length > 0) {
        return [e.changedTouches[0].clientX, e.changedTouches[0].clientY];
      }
      const me = e as MouseEvent;
      return [me.clientX, me.clientY];
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (e.target !== renderer.domElement) return;
      if (document.activeElement === chatInputRef.current) {
        chatInputRef.current?.blur();
      }
      setShowMapMenu(false);
      setShowStatusPicker(false);
      isDragging = true;
      dragDist = 0;
      [lastMX, lastMY] = getClientXY(e);
    };
    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      if (!isDragging) return;
      const [cx, cy] = getClientXY(e);
      const dx = cx - lastMX;
      const dy = cy - lastMY;
      dragDist += Math.hypot(dx, dy);
      eng.camYaw -= dx * 0.007;
      eng.camPitch = Math.max(0.16, Math.min(1.05, eng.camPitch + dy * 0.005));
      lastMX = cx;
      lastMY = cy;
    };
    const onPointerUp = (e: MouseEvent | TouchEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragDist < 8 && e.target === renderer.domElement) {
        const rect = renderer.domElement.getBoundingClientRect();
        const [cx, cy] = getClientXY(e);
        _mouseVec.x = ((cx - rect.left) / rect.width) * 2 - 1;
        _mouseVec.y = -((cy - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_mouseVec, camera);

        const remoteMeshes = Array.from(eng.remotePlayers.values()).map((rp) => rp.mesh);
        const remoteHits = _raycaster.intersectObjects(remoteMeshes, true);
        if (remoteHits.length > 0) {
          let obj: THREE.Object3D | null = remoteHits[0].object;
          while (obj && !obj.userData.remotePlayerId) obj = obj.parent;
          if (obj?.userData?.remotePlayerId) {
            const rp = eng.remotePlayers.get(String(obj.userData.remotePlayerId));
            if (rp) {
              setSelectedNpc(remoteToCardTemplate(rp));
              return;
            }
          }
        }

        const npcMeshes = eng.npcs.map((n) => n.mesh);
        const npcHits = _raycaster.intersectObjects(npcMeshes, true);
        if (npcHits.length > 0) {
          let obj: THREE.Object3D | null = npcHits[0].object;
          while (obj && !obj.userData.npcId) obj = obj.parent;
          if (obj?.userData?.npcId) {
            const found = eng.npcs.find((n) => n.template.id === obj?.userData?.npcId);
            if (found) {
              setSelectedNpc(found.template);
              return;
            }
          }
        }

        if (eng.envData?.vaqueiroStatue) {
          const statueHits = _raycaster.intersectObject(eng.envData.vaqueiroStatue, true);
          if (statueHits.length > 0) {
            eng.particles?.spawnBurst(eng.envData.vaqueiroStatue.position, 'confetti', 24);
            soundscape.playCoinSfx();
            eng.playerSpeech = { text: 'Olha a Estátua do Vaqueiro no Jumento! 🤠🫏', timer: 3.6 };
            return;
          }
        }

        if (_raycaster.ray.intersectPlane(_groundPlane, _hitPt)) {
          eng.targetPos = _hitPt.clone();
          marker.position.set(_hitPt.x, 0.06, _hitPt.z);
          marker.visible = true;
          setPlayerEmote('none');
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (e.target !== renderer.domElement) return;
      eng.camDist = Math.max(5.5, Math.min(22, eng.camDist + e.deltaY * 0.008));
    };

    renderer.domElement.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    renderer.domElement.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('touchend', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    // Collision Resolver
    const resolveCollisions = (pos: THREE.Vector3) => {
      const bound = eng.envData?.bounds || { hw: 122, hd: 122 };
      pos.x = Math.max(-bound.hw, Math.min(bound.hw, pos.x));
      pos.z = Math.max(-bound.hd, Math.min(bound.hd, pos.z));
      const cols = eng.envData?.colliders || [];
      for (const c of cols) {
        if (c.r !== undefined) {
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const dist = Math.hypot(dx, dz);
          const minD = c.r + 0.45;
          if (dist < minD && dist > 0.001) {
            pos.x = c.x + (dx / dist) * minD;
            pos.z = c.z + (dz / dist) * minD;
          }
        } else if (c.hw !== undefined && c.hd !== undefined) {
          if (Math.abs(pos.x - c.x) < c.hw + 0.45 && Math.abs(pos.z - c.z) < c.hd + 0.45) {
            const dx1 = Math.abs(pos.x - (c.x - c.hw - 0.45));
            const dx2 = Math.abs(pos.x - (c.x + c.hw + 0.45));
            const dz1 = Math.abs(pos.z - (c.z - c.hd - 0.45));
            const dz2 = Math.abs(pos.z - (c.z + c.hd + 0.45));
            const m = Math.min(dx1, dx2, dz1, dz2);
            if (m === dx1) pos.x = c.x - c.hw - 0.45;
            else if (m === dx2) pos.x = c.x + c.hw + 0.45;
            else if (m === dz1) pos.z = c.z - c.hd - 0.45;
            else pos.z = c.z + c.hd + 0.45;
          }
        }
      }
    };

    // Main Render Loop
    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();
    let uiSyncAccum = 0;
    let lastLedBeat = -1;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // 0. Dynamic Sertão Wind & Living Sky Atmosphere (Outdoors)
      const isOutdoors = currentSceneIdRef.current === 'street';
      let wind: WindState = { x: 0, z: 0, strength: 0, angle: 0, gust: 0 };
      if (isOutdoors && eng.envData?.atmosphere) {
        wind = animateWorldAtmosphere(eng.envData.atmosphere, dt, elapsed, eng.playerPos);
      }
      eng.wind = wind;

      // 0B. Held Consumable Timer + Natural Sobering + Drunk Hiccups
      if (eng.heldItem !== 'none' && eng.heldItemTimer > 0) {
        eng.heldItemTimer -= dt;
        if (eng.heldItemTimer <= 0) {
          eng.heldItem = 'none';
          setHeldItem('none');
        }
      }
      if (eng.drunkLevel > 0) {
        eng.drunkLevel = Math.max(0, eng.drunkLevel - 0.55 * dt);
        if (eng.drunkLevel >= 58) {
          eng.hiccupTimer -= dt;
          if (eng.hiccupTimer <= 0) {
            eng.hiccupTimer = 5.5 + Math.random() * 4.5;
            eng.particles?.spawnBurst(eng.playerPos, 'hiccup', 8);
            if (!eng.playerSpeech.text) {
              const phrase =
                DRUNK_AUTO_PHRASES[Math.floor(Math.random() * DRUNK_AUTO_PHRASES.length)];
              eng.playerSpeech = { text: phrase, timer: 3.4 };
            }
          }
        }
      }
      const drunkNorm = Math.max(0, (eng.drunkLevel - 32) / 68);

      // 1. Player Movement (WASD / Arrows / Shift / Space / Joystick / Click-to-move)
      let moveX = 0;
      let moveZ = 0;
      if (eng.keys['w'] || eng.keys['arrowup']) moveZ -= 1;
      if (eng.keys['s'] || eng.keys['arrowdown']) moveZ += 1;
      if (eng.keys['a'] || eng.keys['arrowleft']) moveX -= 1;
      if (eng.keys['d'] || eng.keys['arrowright']) moveX += 1;

      const jv = joystickVecRef.current;
      if (Math.hypot(jv.x, jv.y) > 0.1) {
        moveX += jv.x;
        moveZ += jv.y;
      }

      const isMounted = Boolean(eng.mountMesh);
      const isSprinting = Boolean(eng.keys['shift']);
      const mountSpeed = isMounted
        ? MOUNTS.find((m) => m.id === eng.activeMount)?.speed ?? 13.5
        : 7.4;
      // Slightly wobbly slower stride when very drunk
      const drunkSpeedFactor = drunkNorm > 0.4 ? 1 - drunkNorm * 0.16 : 1;
      const speed = mountSpeed * (isSprinting ? 1.42 : 1.0) * drunkSpeedFactor;

      let isMoving = false;
      let dirX = 0;
      let dirZ = 0;

      if (Math.hypot(moveX, moveZ) > 0.05) {
        eng.targetPos = null;
        marker.visible = false;
        const len = Math.hypot(moveX, moveZ);
        moveX /= len;
        moveZ /= len;
        const sinY = Math.sin(eng.camYaw);
        const cosY = Math.cos(eng.camYaw);
        dirX = moveX * cosY + moveZ * sinY;
        dirZ = -moveX * sinY + moveZ * cosY;

        eng.playerPos.x += dirX * speed * dt;
        eng.playerPos.z += dirZ * speed * dt;
        eng.playerPos.y = 0;
        eng.playerRotY = Math.atan2(dirX, dirZ);
        isMoving = true;
      } else if (eng.targetPos) {
        const dx = eng.targetPos.x - eng.playerPos.x;
        const dz = eng.targetPos.z - eng.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.3) {
          eng.targetPos = null;
          marker.visible = false;
        } else {
          dirX = dx / dist;
          dirZ = dz / dist;
          eng.playerPos.x += dirX * speed * dt;
          eng.playerPos.z += dirZ * speed * dt;
          eng.playerPos.y = 0;
          eng.playerRotY = Math.atan2(dx, dz);
          isMoving = true;
        }
      }

      // Dynamic Sertão Wind Aerodynamic Drift (gentle tactile gusts on moving avatars & mounts outdoors)
      if (isOutdoors && wind.strength > 0.18) {
        const pushFactor = isMoving ? (isMounted ? 0.85 : 0.65) : wind.strength > 0.68 ? 0.25 : 0;
        if (pushFactor > 0) {
          eng.playerPos.x += wind.x * pushFactor * dt;
          eng.playerPos.z += wind.z * pushFactor * dt;
        }
      }

      // Real Drunken Stagger Physics (lateral zigzag drift when walking/riding while drunk!)
      if (drunkNorm > 0.12 && isMoving) {
        const swayWave = Math.sin(elapsed * 3.1) * 0.72 + Math.cos(elapsed * 1.7) * 0.28;
        const lateralSpeed = drunkNorm * 2.35 * swayWave;
        // Perpendicular to heading
        const perpX = -dirZ;
        const perpZ = dirX;
        eng.playerPos.x += perpX * lateralSpeed * dt;
        eng.playerPos.z += perpZ * lateralSpeed * dt;
        eng.playerRotY += swayWave * drunkNorm * 0.22;
      }

      // Jump physics
      if (eng.jumpY > 0 || eng.jumpVel > 0) {
        eng.jumpY += eng.jumpVel * dt;
        eng.jumpVel -= 18.5 * dt;
        if (eng.jumpY <= 0) {
          eng.jumpY = 0;
          eng.jumpVel = 0;
        }
      }

      // Broadcast player movement smoothly over WebSocket
      mpRef.current?.sendMove({
        x: eng.playerPos.x,
        z: eng.playerPos.z,
        rotY: eng.playerRotY,
        emote: isMoving && !isMounted ? 'none' : eng.currentEmote || 'none',
        hasDrink: eng.hasDrink || eng.heldItem !== 'none',
        isMoving,
        isSprinting,
      });

      // Seasonal Event 3D Sky Fireworks & Confetti
      if (eng.eventActive && eng.particles) {
        eng.fireworkTimer -= dt;
        if (eng.fireworkTimer <= 0) {
          eng.fireworkTimer = 1.6 + Math.random() * 1.4;
          _fireworkPos.set(
            eng.playerPos.x + (Math.random() - 0.5) * 28,
            isOutdoors ? 14 + Math.random() * 8 : 8 + Math.random() * 4,
            eng.playerPos.z + (Math.random() - 0.5) * 28
          );
          eng.particles.spawnBurst(_fireworkPos, 'firework', 28);
          eng.particles.spawnBurst(eng.playerPos, 'confetti', 12);
          soundscape.playFireworkSfx();
        }
      }

      resolveCollisions(eng.playerPos);

      if (eng.playerGroup && eng.playerMesh) {
        eng.playerGroup.position.set(
          eng.playerPos.x,
          eng.playerPos.y + eng.jumpY,
          eng.playerPos.z
        );
        eng.playerGroup.rotation.y = eng.playerRotY;

        if (eng.mountMesh) {
          animateMount(
            eng.mountMesh,
            isMoving,
            isSprinting,
            dt,
            elapsed,
            wind.strength,
            eng.drunkLevel
          );
        }

        animateAvatar(
          eng.playerMesh,
          {
            emote: isMoving && !isMounted ? 'none' : eng.currentEmote || 'none',
            isMoving,
            isSprinting,
            isMounted,
            jumpOffset: 0,
            hasDrink: eng.hasDrink,
            heldItem: eng.heldItem,
            drunkLevel: eng.drunkLevel,
            windStrength: wind.strength,
            windSwayX: wind.x,
            windSwayZ: wind.z,
          },
          dt,
          elapsed
        );
      }

      // 1B. Pet Companion follow
      if (eng.petMesh) {
        const targetPetX =
          eng.playerPos.x - Math.sin(eng.playerRotY) * 1.65 + Math.cos(eng.playerRotY) * 1.1;
        const targetPetZ =
          eng.playerPos.z - Math.cos(eng.playerRotY) * 1.65 - Math.sin(eng.playerRotY) * 1.1;
        const pdx = targetPetX - eng.petPos.x;
        const pdz = targetPetZ - eng.petPos.z;
        const pDist = Math.hypot(pdx, pdz);
        const petMoving = pDist > 0.25;
        if (petMoving) {
          const step = Math.min(pDist, speed * 0.95 * dt);
          eng.petPos.x += (pdx / pDist) * step;
          eng.petPos.z += (pdz / pDist) * step;
          eng.petMesh.rotation.y = Math.atan2(pdx, pdz);
        }
        eng.petMesh.position.copy(eng.petPos);
        animatePet(eng.petMesh, petMoving, dt, elapsed);
      }

      // 2. NPCs AI & Animations (affected by wind outdoors!)
      eng.npcs.forEach((n) => {
        if (n.speechTimer > 0) {
          n.speechTimer -= dt;
          if (n.speechTimer <= 0) {
            if (n.speechText) {
              n.speechText = '';
              n.speechTimer = 4 + Math.random() * 6;
            } else {
              const phrases = n.template.phrases;
              n.speechText = phrases[Math.floor(Math.random() * phrases.length)];
              n.speechTimer = 4.2;
            }
          }
        }

        let npcMoving = false;
        if (n.emote === 'none') {
          if (n.target) {
            const dx = n.target.x - n.pos.x;
            const dz = n.target.z - n.pos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.3) {
              n.target = null;
              n.waitTimer = 2 + Math.random() * 4;
            } else {
              n.pos.x += (dx / dist) * 2.4 * dt;
              n.pos.z += (dz / dist) * 2.4 * dt;
              n.mesh.rotation.y = Math.atan2(dx, dz);
              npcMoving = true;
            }
          } else {
            n.waitTimer -= dt;
            if (n.waitTimer <= 0) {
              n.target = new THREE.Vector3(
                n.homePos.x + (Math.random() - 0.5) * n.roamRadius * 1.4,
                0,
                n.homePos.z + (Math.random() - 0.5) * n.roamRadius * 1.4
              );
            }
          }
        }
        resolveCollisions(n.pos);
        n.mesh.position.copy(n.pos);
        animateAvatar(
          n.mesh,
          {
            emote: n.emote,
            isMoving: npcMoving,
            hasDrink: n.hasDrink,
            heldItem: n.heldItem,
            windStrength: wind.strength,
            windSwayX: wind.x,
            windSwayZ: wind.z,
          },
          dt,
          elapsed
        );
      });

      // 2A. Real Connected Multiplayer Players
      eng.remotePlayers.forEach((rp) => {
        if (rp.speechTimer > 0) {
          rp.speechTimer -= dt;
          if (rp.speechTimer <= 0) rp.speechText = '';
        }
        rp.pos.lerp(rp.targetPos, Math.min(1, dt * 10));
        let dRot = rp.targetRotY - rp.rotY;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        rp.rotY += dRot * Math.min(1, dt * 10);
        rp.mesh.position.copy(rp.pos);
        rp.mesh.rotation.y = rp.rotY;

        if (rp.mountMesh) {
          animateMount(rp.mountMesh, rp.isMoving, rp.isSprinting, dt, elapsed, wind.strength, 0);
        }
        const avMesh = rp.mesh.userData.avatarMesh as THREE.Group | undefined;
        if (avMesh) {
          animateAvatar(
            avMesh,
            {
              emote: rp.emote,
              isMoving: rp.isMoving,
              isSprinting: rp.isSprinting,
              isMounted: Boolean(rp.mountMesh),
              hasDrink: rp.hasDrink,
              windStrength: wind.strength,
              windSwayX: wind.x,
              windSwayZ: wind.z,
            },
            dt,
            elapsed
          );
        }
        if (rp.petMesh) {
          const tx = rp.pos.x - Math.sin(rp.rotY) * 1.6 + Math.cos(rp.rotY) * 1.1;
          const tz = rp.pos.z - Math.cos(rp.rotY) * 1.6 - Math.sin(rp.rotY) * 1.1;
          rp.petMesh.position.x += (tx - rp.petMesh.position.x) * Math.min(1, dt * 6);
          rp.petMesh.position.z += (tz - rp.petMesh.position.z) * Math.min(1, dt * 6);
          rp.petMesh.rotation.y = rp.rotY;
          animatePet(rp.petMesh, rp.isMoving, dt, elapsed);
        }
      });

      // 2B. Ambient Roaming Animals (affected by Sertão wind)
      if (eng.envData?.ambientAnimals) {
        eng.envData.ambientAnimals.forEach((a) => {
          let moving = false;
          if (a.target) {
            const dx = a.target.x - a.pos.x;
            const dz = a.target.z - a.pos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.35) {
              a.target = null;
              a.waitTimer = 2.5 + Math.random() * 4;
            } else {
              a.pos.x += (dx / dist) * 2.1 * dt;
              a.pos.z += (dz / dist) * 2.1 * dt;
              a.mesh.rotation.y = Math.atan2(dx, dz);
              moving = true;
            }
          } else {
            a.waitTimer -= dt;
            if (a.waitTimer <= 0) {
              a.target = new THREE.Vector3(
                a.homeX + (Math.random() - 0.5) * 10,
                0,
                a.homeZ + (Math.random() - 0.5) * 10
              );
            }
          }
          a.mesh.position.copy(a.pos);
          animateMount(a.mesh, moving, false, dt, elapsed, wind.strength, 0);
        });
      }

      // 3. Environmental Animations
      if (eng.envData?.doors) {
        const s = 1 + Math.sin(elapsed * 4) * 0.08;
        eng.envData.doors.forEach((door) => {
          door.portalMesh.scale.setScalar(s);
        });
      }
      if (eng.envData?.waterDroplets?.length) {
        eng.envData.waterDroplets.forEach((drop) => {
          const { angle, phase } = drop.userData as { angle: number; phase: number };
          const t = (elapsed * 1.3 + phase) % 1;
          const rad = 0.25 + t * 1.15;
          const height = 1.9 + Math.sin(t * Math.PI) * 0.85 - t * 1.2;
          drop.position.set(
            Math.cos(angle) * rad,
            Math.max(0.65, height),
            Math.sin(angle) * rad
          );
        });
      }
      if (eng.envData?.windmills?.length) {
        const spinSpeed = 1.1 + wind.strength * 2.6;
        eng.envData.windmills.forEach((blades) => {
          blades.rotation.z -= dt * spinSpeed;
        });
      }
      if (eng.envData?.oceanWaves?.length) {
        eng.envData.oceanWaves.forEach((wave) => {
          const { baseZ, phase } = wave.userData as { baseZ: number; phase: number };
          wave.position.z = baseZ + Math.sin(elapsed * 1.8 + phase) * 1.6;
        });
      }
      if (eng.envData?.ledTiles?.length) {
        const ledBeat = Math.floor(elapsed * (eng.djMode ? 6 : 2));
        if (ledBeat !== lastLedBeat) {
          lastLedBeat = ledBeat;
          eng.envData.ledTiles.forEach((tile) => {
            const mat = tile.material as THREE.MeshBasicMaterial;
            mat.color.setHex(LED_PALETTE[Math.floor(Math.random() * LED_PALETTE.length)]);
          });
        }
      }
      if (eng.envData?.ferrisWheel) {
        eng.envData.ferrisWheel.rotation.z += dt * 0.36;
        if (eng.envData.ferrisGondolas) {
          const counterRot = -eng.envData.ferrisWheel.rotation.z;
          eng.envData.ferrisGondolas.forEach((g) => {
            g.rotation.z = counterRot;
          });
        }
      }
      if (eng.envData?.carousel) {
        eng.envData.carousel.rotation.y += dt * 0.85;
      }
      if (eng.envData?.pirateShip) {
        eng.envData.pirateShip.rotation.z = Math.sin(elapsed * 1.45) * 0.65;
      }
      if (eng.envData?.discoBall) {
        eng.envData.discoBall.rotation.y += dt * 0.9;
      }

      // Wind-driven whip sway on Vaqueiro Statue
      if (eng.envData?.vaqueiroStatue?.userData?.whipGroup) {
        const wg = eng.envData.vaqueiroStatue.userData.whipGroup as THREE.Group;
        wg.rotation.y =
          Math.sin(elapsed * (2.2 + wind.strength * 2.8)) * (0.12 + wind.strength * 0.22);
      }

      // 3B. PALCO DA ESTAÇÃO DAS ARTES: STROBE LIGHTS & AUTOMATIC FIREWORKS
      if (currentSceneIdRef.current === 'estacao' && eng.envData?.stageStrobes) {
        const isStageZone = (x: number, z: number) => Math.abs(x) < 10.5 && z < -5.5 && z > -18.5;
        let dancersOnStage = 0;

        if (DANCE_ID_SET.has(eng.currentEmote) && isStageZone(eng.playerPos.x, eng.playerPos.z)) {
          dancersOnStage += 1;
        }
        eng.remotePlayers.forEach((rp) => {
          if (DANCE_ID_SET.has(rp.emote) && isStageZone(rp.pos.x, rp.pos.z)) {
            dancersOnStage += 1;
          }
        });
        eng.npcs.forEach((n) => {
          if (DANCE_ID_SET.has(n.emote) && isStageZone(n.pos.x, n.pos.z)) {
            dancersOnStage += 1;
          }
        });
        eng.stageDancersCount = dancersOnStage;

        const { lights, beams, pods } = eng.envData.stageStrobes;
        if (dancersOnStage >= 2) {
          const strobeTick = Math.floor(elapsed * 12);
          const strobeFlash = strobeTick % 2 === 0;
          lights.forEach((light, i) => {
            const colHex = strobeFlash
              ? 0xffffff
              : STROBE_PALETTE[(strobeTick + i) % STROBE_PALETTE.length];
            light.color.setHex(colHex);
            light.intensity = strobeFlash ? 6.8 : 1.4;
          });
          pods.forEach((pod, i) => {
            const mat = pod.material as THREE.MeshBasicMaterial;
            mat.color.setHex(
              strobeFlash ? 0xffffff : STROBE_PALETTE[(strobeTick + i) % STROBE_PALETTE.length]
            );
          });
          beams.forEach((beam, i) => {
            const phase = Number(beam.userData.phase || 0);
            beam.rotation.z = Math.sin(elapsed * 3.4 + phase) * 0.52;
            beam.rotation.x = 0.22 + Math.cos(elapsed * 2.3 + phase) * 0.16;
            const mat = beam.material as THREE.MeshBasicMaterial;
            mat.color.setHex(
              strobeFlash ? 0xffffff : STROBE_PALETTE[(strobeTick + i) % STROBE_PALETTE.length]
            );
            mat.opacity = strobeFlash ? 0.34 : 0.12;
          });

          eng.stageFireworkTimer -= dt;
          if (eng.stageFireworkTimer <= 0) {
            eng.stageFireworkTimer = 0.95 + Math.random() * 0.55;
            _fireworkPos.set(
              (Math.random() - 0.5) * 14.5,
              7.2 + Math.random() * 3.6,
              -14.2 + (Math.random() - 0.5) * 3.2
            );
            eng.particles?.spawnBurst(_fireworkPos, 'firework', 28);
            _fireworkPos.set((Math.random() - 0.5) * 10, 1.4, -13.2);
            eng.particles?.spawnBurst(_fireworkPos, 'confetti', 14);
            soundscape.playFireworkSfx();
          }
        } else {
          lights.forEach((light) => {
            light.intensity = 0;
          });
          pods.forEach((pod) => {
            (pod.material as THREE.MeshBasicMaterial).color.setHex(0x334155);
          });
          beams.forEach((beam) => {
            (beam.material as THREE.MeshBasicMaterial).opacity = 0;
          });
        }
      } else {
        eng.stageDancersCount = 0;
      }

      // 3C. Sertão Ground Dust Puffs kicked up behind walking feet / hooves & wind gusts!
      if (isOutdoors && isMoving && eng.jumpY <= 0.05) {
        eng.dustTimer -= dt;
        if (eng.dustTimer <= 0) {
          eng.dustTimer = isMounted || isSprinting ? 0.14 : 0.28;
          eng.particles?.spawnBurst(eng.playerPos, 'dust', isMounted ? 5 : 3);
        }
      }

      // 4. Particles
      eng.particles?.update(dt);

      // 5. Smooth Third-person Camera Follow + Drunk Dutch-Tilt Sway
      const seatBoost = isMounted ? 0.75 : 0;
      _camDesired.set(
        eng.playerPos.x + Math.sin(eng.camYaw) * Math.cos(eng.camPitch) * eng.camDist,
        eng.playerPos.y + 1.5 + seatBoost + Math.sin(eng.camPitch) * eng.camDist,
        eng.playerPos.z + Math.cos(eng.camYaw) * Math.cos(eng.camPitch) * eng.camDist
      );
      const dampLambda = 8;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, dampLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, dampLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, dampLambda, dt);

      const lookSwayX = drunkNorm > 0.15 ? Math.sin(elapsed * 1.4) * drunkNorm * 0.45 : 0;
      const lookSwayY = drunkNorm > 0.15 ? Math.cos(elapsed * 2.1) * drunkNorm * 0.22 : 0;
      camera.lookAt(
        eng.playerPos.x + lookSwayX,
        eng.playerPos.y + 1.25 + seatBoost + lookSwayY,
        eng.playerPos.z
      );

      // Real Drunk Camera Roll / Dutch Tilt
      if (drunkNorm > 0.15) {
        camera.rotateZ(Math.sin(elapsed * 1.85) * drunkNorm * 0.085);
      }

      const targetFov = isMoving && (isSprinting || isMounted) ? 55 : 50;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
        camera.updateProjectionMatrix();
      }

      if (isOutdoors && eng.sunLight) {
        const wCfgNow = WEATHER_MODES[weatherRef.current];
        eng.sunLight.position.set(
          eng.playerPos.x + wCfgNow.sunPos[0],
          wCfgNow.sunPos[1],
          eng.playerPos.z + wCfgNow.sunPos[2]
        );
        eng.sunLight.target.position.copy(eng.playerPos);
        eng.sunLight.target.updateMatrixWorld();
      }

      renderer.render(scene, camera);

      // 6. Sync 2D Speech Bubbles, Door Proximity, Drunk Level & Spatial Audio
      uiSyncAccum += dt;
      if (uiSyncAccum > 0.06) {
        uiSyncAccum = 0;

        setDrunkLevel((prev) => {
          const rounded = Math.round(eng.drunkLevel);
          return prev === rounded ? prev : rounded;
        });

        if (eng.playerSpeech.timer > 0) {
          eng.playerSpeech.timer -= 0.06;
          if (eng.playerSpeech.timer <= 0) eng.playerSpeech.text = '';
        }

        if (isOutdoors) {
          const detected = detectMunicipality(eng.playerPos.x, eng.playerPos.z);
          setCurrentTownId((prev) => (prev === detected.id ? prev : detected.id));
        }

        let foundDoor: NearbyDoor | null = null;
        if (eng.envData?.doors) {
          for (const door of eng.envData.doors) {
            if (Math.hypot(eng.playerPos.x - door.x, eng.playerPos.z - door.z) < 2.8) {
              foundDoor = { type: 'enter', venue: door.venue };
              break;
            }
          }
        } else if (eng.envData?.exitDoorPos) {
          const ed = eng.envData.exitDoorPos;
          if (Math.hypot(eng.playerPos.x - ed.x, eng.playerPos.z - ed.z) < 2.8) {
            foundDoor = { type: 'exit' };
          }
        }
        setNearbyDoor((prev) => {
          if (prev?.type === foundDoor?.type && prev?.venue?.id === foundDoor?.venue?.id) {
            return prev;
          }
          return foundDoor;
        });

        const cw = container.clientWidth || window.innerWidth;
        const ch = container.clientHeight || window.innerHeight;
        const nextBubbles: BubbleData[] = [];

        const projectHead = (
          pos: THREE.Vector3,
          yOffset: number,
          id: string,
          name: string,
          flag: string,
          text: string,
          isPlayer = false,
          photoUrl?: string
        ) => {
          if (!isPlayer && pos.distanceTo(eng.playerPos) > 46) return;
          _projectVec.set(pos.x, pos.y + yOffset, pos.z);
          _projectVec.project(camera);
          if (_projectVec.z > 1) return;
          const sx = (_projectVec.x * 0.5 + 0.5) * cw;
          const sy = (-_projectVec.y * 0.5 + 0.5) * ch;
          if (sx < -120 || sx > cw + 120 || sy < -80 || sy > ch + 80) return;
          nextBubbles.push({ id, name, flag, text, x: sx, y: sy, isPlayer, photoUrl });
        };

        const playerHeadY =
          (isMounted ? MOUNTS.find((m) => m.id === eng.activeMount)?.seatHeight ?? 1.0 : 0) +
          2.05 +
          eng.jumpY;

        const playerBadgeName = `${eng.socialStatusEmoji} ${eng.profileName || 'Você'}${
          eng.drunkLevel >= 58 ? ' 🥴' : ''
        }`;

        projectHead(
          eng.playerPos,
          playerHeadY,
          'player',
          playerBadgeName,
          eng.profileFlag,
          eng.playerSpeech.text,
          true,
          eng.profilePhotoUrl
        );
        eng.npcs.forEach((n) => {
          projectHead(
            n.pos,
            2.05,
            n.template.id,
            n.template.name,
            n.template.flag,
            n.speechText,
            false
          );
        });
        eng.remotePlayers.forEach((rp) => {
          const rHeadY = (rp.mountMesh ? 1.0 : 0) + 2.08;
          projectHead(
            rp.pos,
            rHeadY,
            rp.id,
            `🟢 ${rp.profile.name}`,
            rp.profile.flag,
            rp.speechText,
            false,
            rp.profile.photoUrl
          );
        });
        setBubbles(nextBubbles);
        setStageShowDancers((prev) =>
          prev === eng.stageDancersCount ? prev : eng.stageDancersCount
        );

        // Spatial Dynamic Audio Zone Update
        let desiredZone: AudioZoneId = 'sertao';
        if (eng.eventActive) {
          desiredZone = 'forro';
        } else if (currentSceneIdRef.current === 'estacao') {
          const nearCarousel = Math.hypot(eng.playerPos.x - 10.5, eng.playerPos.z - 2.5) < 8.5;
          desiredZone = nearCarousel ? 'carrossel' : 'forro';
        } else if (currentSceneIdRef.current === 'balada') {
          desiredZone = 'balada';
        } else if (currentSceneIdRef.current === 'bar' || currentSceneIdRef.current === 'cafe') {
          desiredZone = 'bar_cafe';
        } else if (isOutdoors) {
          const det = detectMunicipality(eng.playerPos.x, eng.playerPos.z);
          if (det.id === 'tibau') desiredZone = 'tibau';
          else if (Math.hypot(eng.playerPos.x + 22, eng.playerPos.z + 18) < 18) desiredZone = 'forro';
          else desiredZone = 'sertao';
        }
        soundscape.setZone(desiredZone);
        const zInfo = soundscape.getZoneInfo();
        setRadioStation((prev) => {
          const nextLabel = `${zInfo.emoji} ${zInfo.station}`;
          return prev === nextLabel ? prev : nextLabel;
        });
      }

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    const onResize = () => {
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurWindow);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('touchend', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (envTex) envTex.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      eng.scene = null;
      eng.renderer = null;
      eng.playerGroup = null;
      eng.playerMesh = null;
      eng.mountMesh = null;
      eng.petMesh = null;
      eng.npcs = [];
    };
    // Initialize once when entering 'world'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Sync React state -> Engine Refs
  useEffect(() => {
    const eng = engineRef.current;
    eng.currentEmote = playerEmote;
    eng.hasDrink = hasDrink;
    eng.heldItem = heldItem;
    eng.djMode = djMode;
    eng.profileName = profile.name;
    eng.profileFlag = profile.flag;
    eng.profilePhotoUrl = profile.photoUrl;
    eng.activeMount = avatarConfig.mount;
    eng.activePet = avatarConfig.pet;
    eng.socialStatusEmoji = activeStatusDef.emoji;
  }, [
    playerEmote,
    hasDrink,
    heldItem,
    djMode,
    profile,
    avatarConfig.mount,
    avatarConfig.pet,
    activeStatusDef.emoji,
  ]);

  // Rebuild Player 3D Mesh + Mount + Pet when avatarConfig changes in-game
  useEffect(() => {
    if (screen !== 'world') return;
    rebuildPlayerAndPet(avatarConfig, currentSceneId);
    mpRef.current?.sendAvatarUpdate(profile, avatarConfig);
  }, [avatarConfig, currentSceneId, screen, rebuildPlayerAndPet, profile]);

  // Real-time WebSocket Multiplayer Connection
  useEffect(() => {
    if (screen !== 'world') return;
    const mp = new MultiplayerClient({
      onWelcome: (data) => {
        setOnlineCount(data.onlineCount);
        setSeasonalEvent(data.event);
        engineRef.current.eventActive = Boolean(data.event?.active);
        clearAllRemotePlayers();
        data.players.forEach((p) => upsertRemotePlayerMesh(p));
      },
      onOnlineCount: (count) => setOnlineCount(count),
      onRoomState: (_room, list) => {
        clearAllRemotePlayers();
        list.forEach((p) => upsertRemotePlayerMesh(p));
      },
      onPlayerJoined: (p) => {
        upsertRemotePlayerMesh(p);
        addChatMessage(
          currentSceneIdRef.current,
          'Moscool',
          `🟢 ${p.profile?.name || 'Alguém'} chegou na praça!`,
          true
        );
      },
      onPlayerLeft: (id) => removeRemotePlayerMesh(id),
      onPlayerMoved: (m) => {
        const rp = engineRef.current.remotePlayers.get(m.id);
        if (!rp) return;
        rp.targetPos.set(m.x, 0, m.z);
        rp.targetRotY = m.rotY;
        rp.emote = m.emote;
        rp.hasDrink = m.hasDrink;
        rp.isMoving = m.isMoving;
        rp.isSprinting = m.isSprinting;
      },
      onPlayerUpdated: (p) => upsertRemotePlayerMesh(p),
      onChatMsg: (senderId, senderName, text) => {
        const rp = engineRef.current.remotePlayers.get(senderId);
        if (rp) {
          rp.speechText = text;
          rp.speechTimer = 4.6;
          // Detect simultaneous cachaça drinking with a real online player!
          const matchedDrink = BOTECO_DRINKS.slice(0, 3).find((d) =>
            text.toLowerCase().includes(d.shortLabel.toLowerCase())
          );
          const recentlySipped = Date.now() - lastCachacaSipAtRef.current < 9000;
          if (
            matchedDrink &&
            rp.pos.distanceTo(engineRef.current.playerPos) < 18 &&
            (recentlySipped || text.toLowerCase().includes('rodada'))
          ) {
            triggerGroupToastCelebration(
              matchedDrink,
              [engineRef.current.playerPos.clone(), rp.pos.clone()],
              2
            );
          }
        }
        addChatMessage(currentSceneIdRef.current, `🟢 ${senderName}`, text);
      },
      onSyncDance: (_senderId, senderName, danceId) => {
        addChatMessage(
          currentSceneIdRef.current,
          'Palco',
          `💃 ${senderName} puxou um passo sincronizado (${danceId})!`,
          true
        );
        engineRef.current.particles?.spawnBurst(engineRef.current.playerPos, 'music', 16);
        if (currentSceneIdRef.current === 'estacao') {
          _fireworkPos.set(0, 8.8, -14.2);
          engineRef.current.particles?.spawnBurst(_fireworkPos, 'firework', 26);
          soundscape.playFireworkSfx();
        }
      },
      onPokeReceived: (fromId, fromName) => {
        soundscape.playPokeSfx();
        engineRef.current.particles?.spawnBurst(engineRef.current.playerPos, 'sparkle', 18);
        engineRef.current.playerSpeech = { text: `👉 ${fromName} me cutucou! 😂`, timer: 3.4 };
        addChatMessage(currentSceneIdRef.current, 'Social', `👉 ${fromName} te cutucou!`, true);
        setPrivateChats((prev) => ({
          ...prev,
          [fromId]: [
            ...(prev[fromId] || []).slice(-45),
            {
              id: `poke_in_${Date.now()}`,
              sender: 'system',
              senderName: 'Sistema',
              timestamp: nowTimeStr(),
              kind: 'poke',
              text: `👉 ${fromName} te cutucou ao vivo!`,
            },
          ],
        }));
      },
      onFriendRequestReceived: (fromId, fromName) => {
        soundscape.playCoinSfx();
        setIncomingFriendReq({ fromId, fromName });
        addChatMessage(currentSceneIdRef.current, 'Amizade', `🤝 ${fromName} pediu sua amizade!`, true);
      },
      onFriendAccepted: (fromId, fromName) => {
        setPendingFriends((prev) => prev.filter((id) => id !== fromId));
        setFriends((prev) => (prev.includes(fromId) ? prev : [...prev, fromId]));
        soundscape.playWinFanfare();
        addChatMessage(
          currentSceneIdRef.current,
          'Amizade',
          `🤝 ${fromName} aceitou sua amizade!`,
          true
        );
      },
      onDmReceived: (fromId, fromName, message) => {
        soundscape.playPokeSfx();
        const incoming: PrivateMessage = { ...message, sender: 'npc', senderName: fromName };
        setPrivateChats((prev) => ({
          ...prev,
          [fromId]: [...(prev[fromId] || []).slice(-45), incoming],
        }));
        setUnreadPrivate((u) => ({ ...u, [fromId]: (u[fromId] || 0) + 1 }));
        addChatMessage(
          currentSceneIdRef.current,
          'Privado',
          `🔒 Nova mensagem privada de ${fromName}!`,
          true
        );
      },
      onDmViewOnceOpened: (fromId, messageId) => {
        setPrivateChats((prev) => ({
          ...prev,
          [fromId]: (prev[fromId] || []).map((m) =>
            m.id === messageId ? { ...m, viewed: true, imageUrl: undefined } : m
          ),
        }));
      },
      onEventState: (evt, justStarted) => {
        setSeasonalEvent(evt);
        engineRef.current.eventActive = Boolean(evt?.active);
        if (justStarted && evt) {
          soundscape.playWinFanfare();
          addChatMessage(
            currentSceneIdRef.current,
            evt.title,
            `${evt.emoji} ${evt.title} COMEÇOU! ${evt.subtitle}`,
            true
          );
          engineRef.current.npcs.forEach((n) => {
            n.emote = evt.eventId === 'cidade_junina' ? 'quadrilha' : 'forro';
          });
        }
      },
      onLeaderboardUpdate: () => {},
    });

    mpRef.current = mp;
    mp.connect({
      room: currentSceneIdRef.current,
      profile,
      avatar: avatarConfig,
      x: engineRef.current.playerPos.x,
      z: engineRef.current.playerPos.z,
      rotY: engineRef.current.playerRotY,
    });

    return () => {
      mp.disconnect();
      mpRef.current = null;
      soundscape.setEnabled(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Sync Weather Lighting
  useEffect(() => {
    applyLightingForScene(currentSceneId, weather);
  }, [weather, currentSceneId, applyLightingForScene]);

  // Keyboard custom event listeners
  useEffect(() => {
    const handleDoor = () => {
      if (!nearbyDoor) return;
      if (nearbyDoor.type === 'enter' && nearbyDoor.venue) {
        switchScene(nearbyDoor.venue.id);
      } else if (nearbyDoor.type === 'exit') {
        switchScene('street');
      }
    };
    const handleCycleMount = () => {
      const idx = MOUNTS.findIndex((m) => m.id === avatarConfig.mount);
      const next = MOUNTS[(idx + 1) % MOUNTS.length] || MOUNTS[0];
      selectMount(next.id);
    };
    const handleQuickEmote = (ev: Event) => {
      const custom = ev as CustomEvent<Exclude<EmoteId, 'none'>>;
      if (custom.detail) triggerEmote(custom.detail);
    };
    const handleSnapShortcut = () => {
      window.dispatchEvent(new CustomEvent('moscool-do-polaroid'));
    };

    window.addEventListener('moscool-press-e', handleDoor);
    window.addEventListener('moscool-cycle-mount', handleCycleMount);
    window.addEventListener('moscool-emote', handleQuickEmote);
    window.addEventListener('moscool-snap-photo', handleSnapShortcut);
    return () => {
      window.removeEventListener('moscool-press-e', handleDoor);
      window.removeEventListener('moscool-cycle-mount', handleCycleMount);
      window.removeEventListener('moscool-emote', handleQuickEmote);
      window.removeEventListener('moscool-snap-photo', handleSnapShortcut);
    };
  }, [nearbyDoor, switchScene, avatarConfig.mount, selectMount, triggerEmote]);

  // =========================================================================
  // CHAT SUBMISSION (ENTER SENDS + SLURS WHEN DRUNK + BLURS BACK TO WALKING)
  // =========================================================================
  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const rawTxt = chatInput.trim();
    const eng = engineRef.current;

    if (rawTxt) {
      const txt = slurDrunkText(rawTxt, eng.drunkLevel);
      eng.playerSpeech = { text: txt, timer: 4.8 };
      addChatMessage(currentSceneId, profile.name || 'Você', txt);
      mpRef.current?.sendChat(txt);
      setChatInput('');

      const nearbyNpc = eng.npcs.find((n) => n.pos.distanceTo(eng.playerPos) < 14);
      if (nearbyNpc) {
        window.setTimeout(() => {
          const reply =
            eng.drunkLevel >= 65 && Math.random() < 0.6
              ? 'Kkkkkk eita que tu já tomou todas de cachaça hein! 🥴🥃'
              : nearbyNpc.template.phrases[
                  Math.floor(Math.random() * nearbyNpc.template.phrases.length)
                ];
          nearbyNpc.speechText = reply;
          nearbyNpc.speechTimer = 4.2;
          addChatMessage(currentSceneId, nearbyNpc.template.name, reply);
        }, 850);
      }
    }

    chatInputRef.current?.blur();
  };

  const getFriendStatus = (npcId: string): FriendStatus => {
    if (friends.includes(npcId)) return 'friends';
    if (pendingFriends.includes(npcId)) return 'pending';
    return 'none';
  };

  const appendPrivateMsg = useCallback((npcId: string, msg: PrivateMessage) => {
    setPrivateChats((prev) => ({
      ...prev,
      [npcId]: [...(prev[npcId] || []).slice(-45), msg],
    }));
  }, []);

  const triggerPokeNpc = useCallback(
    (npc: NpcTemplate) => {
      const eng = engineRef.current;
      const isReal = npc.id.startsWith('plr_');
      soundscape.playPokeSfx();
      const npcObj = eng.npcs.find((n) => n.template.id === npc.id);
      setPokesByNpc((prev) => ({ ...prev, [npc.id]: (prev[npc.id] || 0) + 1 }));
      eng.playerSpeech = { text: `Cutuquei ${npc.name}! 👉😄`, timer: 3.2 };

      appendPrivateMsg(npc.id, {
        id: `poke_${Date.now()}_${Math.random()}`,
        sender: 'system',
        senderName: 'Sistema',
        timestamp: nowTimeStr(),
        kind: 'poke',
        text: `👉 Você cutucou ${npc.name}!`,
      });

      if (isReal) {
        mpRef.current?.sendPoke(npc.id);
        addChatMessage(currentSceneId, 'Social', `👉 Você cutucou ${npc.name} ao vivo!`, true);
        return;
      }

      if (npcObj) {
        eng.particles?.spawnBurst(npcObj.pos, 'sparkle', 16);
        npcObj.emote = 'surprised';
        npcObj.speechText = 'Ei!! Me cutucou foi? 😂👉';
        npcObj.speechTimer = 3.6;
        window.setTimeout(() => {
          if (npcObj) npcObj.emote = 'laugh';
        }, 1200);
        window.setTimeout(() => {
          if (npcObj) npcObj.emote = 'none';
        }, 3200);
      }

      addChatMessage(currentSceneId, 'Social', `👉 Você cutucou ${npc.name}!`, true);

      window.setTimeout(() => {
        appendPrivateMsg(npc.id, {
          id: `pokeback_${Date.now()}_${Math.random()}`,
          sender: 'system',
          senderName: 'Sistema',
          timestamp: nowTimeStr(),
          kind: 'poke',
          text: `👉 ${npc.name} te cutucou de volta! 😄`,
        });
      }, 1700);
    },
    [addChatMessage, appendPrivateMsg, currentSceneId]
  );

  const requestFriendNpc = useCallback(
    (npc: NpcTemplate) => {
      if (friends.includes(npc.id) || pendingFriends.includes(npc.id)) return;
      const isReal = npc.id.startsWith('plr_');
      setPendingFriends((prev) => [...prev, npc.id]);
      const eng = engineRef.current;
      const npcObj = eng.npcs.find((n) => n.template.id === npc.id);
      eng.playerSpeech = { text: `Mandei pedido de amizade pra ${npc.name}! 🤝`, timer: 3.2 };
      addChatMessage(currentSceneId, 'Amizade', `📨 Pedido de amizade enviado para ${npc.name}...`, true);

      if (isReal) {
        mpRef.current?.sendFriendRequest(npc.id);
        return;
      }

      window.setTimeout(() => {
        setPendingFriends((prev) => prev.filter((id) => id !== npc.id));
        setFriends((prev) => (prev.includes(npc.id) ? prev : [...prev, npc.id]));
        if (npcObj) {
          eng.particles?.spawnBurst(npcObj.pos, 'heart', 18);
          npcObj.emote = 'happy';
          npcObj.speechText = 'Aceitei sua amizade! 🤝✨';
          npcObj.speechTimer = 4.2;
          window.setTimeout(() => {
            if (npcObj) npcObj.emote = 'none';
          }, 3000);
        }
        appendPrivateMsg(npc.id, {
          id: `fr_${Date.now()}`,
          sender: 'system',
          senderName: 'Sistema',
          timestamp: nowTimeStr(),
          kind: 'poke',
          text: `🤝 ${npc.name} aceitou seu pedido de amizade!`,
        });
        addChatMessage(
          currentSceneId,
          'Amizade',
          `🤝 ${npc.name} aceitou seu pedido de amizade no Moscool!`,
          true
        );
      }, 1500);
    },
    [addChatMessage, appendPrivateMsg, currentSceneId, friends, pendingFriends]
  );

  const scheduleNpcPrivateReply = useCallback(
    (npc: NpcTemplate, triggerKind: 'text' | 'voice' | 'photo') => {
      if (npc.id.startsWith('plr_')) return;
      window.setTimeout(() => {
        const roll = Math.random();
        if (triggerKind === 'photo' || roll < 0.25) {
          appendPrivateMsg(npc.id, {
            id: `npc_photo_${Date.now()}_${Math.random()}`,
            sender: 'npc',
            senderName: npc.name,
            timestamp: nowTimeStr(),
            kind: 'photo',
            imageUrl: createNpcPostcardDataUrl(npc.name),
            viewOnce: true,
            viewed: false,
          });
        } else if (triggerKind === 'voice' || roll < 0.55) {
          appendPrivateMsg(npc.id, {
            id: `npc_voice_${Date.now()}_${Math.random()}`,
            sender: 'npc',
            senderName: npc.name,
            timestamp: nowTimeStr(),
            kind: 'voice',
            audioDuration: 2 + Math.floor(Math.random() * 3),
            isSynthVoice: true,
          });
        } else {
          const reply = npc.phrases[Math.floor(Math.random() * npc.phrases.length)];
          appendPrivateMsg(npc.id, {
            id: `npc_txt_${Date.now()}_${Math.random()}`,
            sender: 'npc',
            senderName: npc.name,
            timestamp: nowTimeStr(),
            kind: 'text',
            text: reply,
          });
        }
      }, 1050);
    },
    [appendPrivateMsg]
  );

  const handleSendPrivateText = useCallback(
    (rawTxt: string) => {
      if (!activePrivateNpc) return;
      const txt = slurDrunkText(rawTxt, engineRef.current.drunkLevel);
      const msg: PrivateMessage = {
        id: `me_txt_${Date.now()}_${Math.random()}`,
        sender: 'me',
        senderName: profile.name || 'Você',
        timestamp: nowTimeStr(),
        kind: 'text',
        text: txt,
      };
      appendPrivateMsg(activePrivateNpc.id, msg);
      if (activePrivateNpc.id.startsWith('plr_')) {
        mpRef.current?.sendDm(activePrivateNpc.id, msg);
      } else {
        scheduleNpcPrivateReply(activePrivateNpc, 'text');
      }
    },
    [activePrivateNpc, appendPrivateMsg, profile.name, scheduleNpcPrivateReply]
  );

  const handleSendPrivateVoice = useCallback(
    (audioUrl: string | undefined, durationSec: number, isSynth: boolean) => {
      if (!activePrivateNpc) return;
      const msg: PrivateMessage = {
        id: `me_voice_${Date.now()}_${Math.random()}`,
        sender: 'me',
        senderName: profile.name || 'Você',
        timestamp: nowTimeStr(),
        kind: 'voice',
        audioUrl,
        audioDuration: durationSec,
        isSynthVoice: isSynth,
      };
      appendPrivateMsg(activePrivateNpc.id, msg);
      if (activePrivateNpc.id.startsWith('plr_')) {
        if (audioUrl && audioUrl.startsWith('blob:')) {
          fetch(audioUrl)
            .then((r) => r.blob())
            .then((blob) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                mpRef.current?.sendDm(activePrivateNpc.id, {
                  ...msg,
                  audioUrl: typeof reader.result === 'string' ? reader.result : undefined,
                });
              };
              reader.readAsDataURL(blob);
            })
            .catch(() => mpRef.current?.sendDm(activePrivateNpc.id, msg));
        } else {
          mpRef.current?.sendDm(activePrivateNpc.id, msg);
        }
      } else {
        scheduleNpcPrivateReply(activePrivateNpc, 'voice');
      }
    },
    [activePrivateNpc, appendPrivateMsg, profile.name, scheduleNpcPrivateReply]
  );

  const handleSendPrivatePhoto = useCallback(
    (imageUrl: string, viewOnce: boolean) => {
      if (!activePrivateNpc) return;
      const msg: PrivateMessage = {
        id: `me_photo_${Date.now()}_${Math.random()}`,
        sender: 'me',
        senderName: profile.name || 'Você',
        timestamp: nowTimeStr(),
        kind: 'photo',
        imageUrl,
        viewOnce,
        viewed: false,
      };
      appendPrivateMsg(activePrivateNpc.id, msg);
      if (activePrivateNpc.id.startsWith('plr_')) {
        mpRef.current?.sendDm(activePrivateNpc.id, msg);
      } else {
        scheduleNpcPrivateReply(activePrivateNpc, 'photo');
      }
    },
    [activePrivateNpc, appendPrivateMsg, profile.name, scheduleNpcPrivateReply]
  );

  const handleConsumeViewOnce = useCallback(
    (msgId: string) => {
      if (!activePrivateNpc) return;
      setPrivateChats((prev) => {
        const list = prev[activePrivateNpc.id] || [];
        return {
          ...prev,
          [activePrivateNpc.id]: list.map((m) =>
            m.id === msgId ? { ...m, viewed: true, imageUrl: undefined } : m
          ),
        };
      });
      if (activePrivateNpc.id.startsWith('plr_')) {
        mpRef.current?.sendDmViewOnceOpened(activePrivateNpc.id, msgId);
      }
    },
    [activePrivateNpc]
  );

  // Pro Camera Capture with Optical Zoom FOV
  const handleCaptureWorldPhoto = useCallback((zoomLevel = 1.0): string | null => {
    const eng = engineRef.current;
    if (!eng.renderer || !eng.scene || !eng.camera) return null;
    const prevFov = eng.camera.fov;
    try {
      if (zoomLevel > 1.01) {
        eng.camera.fov = Math.max(18, 50 / zoomLevel);
        eng.camera.updateProjectionMatrix();
      }
      eng.renderer.render(eng.scene, eng.camera);
      const data = eng.renderer.domElement.toDataURL('image/png');
      return data;
    } catch {
      return null;
    } finally {
      if (eng.camera && eng.camera.fov !== prevFov) {
        eng.camera.fov = prevFov;
        eng.camera.updateProjectionMatrix();
      }
    }
  }, []);

  const handleSnapStudioPhoto = useCallback(
    (zoomOverride?: number) => {
      const z = typeof zoomOverride === 'number' ? zoomOverride : photoZoom;
      const dataUrl = handleCaptureWorldPhoto(z);
      if (!dataUrl) return;
      soundscape.playShutterSfx();
      const locationLabel = currentVenue
        ? `${currentVenue.emoji} ${currentVenue.shortName} • Mossoró, RN`
        : `${currentTown.emoji} ${currentTown.name}, RN`;
      const snap: PhotoSnapshot = {
        id: `${Date.now()}`,
        dataUrl,
        locationLabel,
        timestamp: nowTimeStr(),
      };
      setPhotoAlbum((prev) => [snap, ...prev].slice(0, 12));
      setSelectedPhoto(snap);
      setShowPhotoStudio(true);
    },
    [currentTown.emoji, currentTown.name, currentVenue, handleCaptureWorldPhoto, photoZoom]
  );

  useEffect(() => {
    const onDoPolaroid = () => handleSnapStudioPhoto();
    window.addEventListener('moscool-do-polaroid', onDoPolaroid);
    return () => window.removeEventListener('moscool-do-polaroid', onDoPolaroid);
  }, [handleSnapStudioPhoto]);

  const handleNpcAction = (action: SocialCardAction) => {
    if (!selectedNpc) return;
    const eng = engineRef.current;
    const npcObj = eng.npcs.find((n) => n.template.id === selectedNpc.id);

    if (action === 'private_chat') {
      const target = selectedNpc;
      setSelectedNpc(null);
      setActivePrivateNpc(target);
      setUnreadPrivate((u) => ({ ...u, [target.id]: 0 }));
    } else if (action === 'poke') {
      triggerPokeNpc(selectedNpc);
    } else if (action === 'friend') {
      requestFriendNpc(selectedNpc);
    } else if (action === 'hug') {
      setPlayerEmote('hug');
      eng.particles?.spawnBurst(eng.playerPos, 'heart', 18);
      eng.playerSpeech = { text: `Abraço apertado em ${selectedNpc.name}! 🤗❤️`, timer: 3.4 };
      if (npcObj) {
        npcObj.emote = 'hug';
        eng.particles?.spawnBurst(npcObj.pos, 'heart', 18);
        npcObj.speechText = 'Awnn que abraço bom! 🤗✨';
        npcObj.speechTimer = 3.8;
        window.setTimeout(() => {
          if (npcObj) npcObj.emote = 'none';
        }, 2800);
      }
      addChatMessage(
        currentSceneId,
        profile.name || 'Você',
        `🤗 Deu um abraço em ${selectedNpc.name}!`
      );
      setSelectedNpc(null);
    } else if (action === 'match') {
      if (!matches.includes(selectedNpc.id)) setMatches((m) => [...m, selectedNpc.id]);
      if (npcObj) {
        eng.particles?.spawnBurst(npcObj.pos, 'heart', 20);
        npcObj.emote = 'love';
        npcObj.speechText = 'Deu Match! ❤️ Chama no privado!';
        npcObj.speechTimer = 4.5;
        window.setTimeout(() => {
          if (npcObj) npcObj.emote = 'none';
        }, 3500);
      }
      addChatMessage(currentSceneId, 'Social', `❤️ Você deu Match com ${selectedNpc.name}!`, true);
    } else if (action === 'drink') {
      const randDrink = BOTECO_DRINKS[Math.floor(Math.random() * 3)]; // Ypióca, Pitú or 51!
      consumeBotecoItem(randDrink, true);
      const positions: THREE.Vector3[] = [eng.playerPos.clone()];
      if (npcObj) {
        npcObj.hasDrink = true;
        npcObj.heldItem = randDrink.id;
        npcObj.emote = 'toast';
        npcObj.speechText = `TIM-TIM! Valeu pela ${randDrink.shortLabel}! 🥃✨`;
        npcObj.speechTimer = 4.5;
        positions.push(npcObj.pos.clone());
        window.setTimeout(() => {
          if (npcObj) npcObj.emote = 'drink_gulp';
        }, 1450);
        window.setTimeout(() => {
          if (npcObj) npcObj.emote = 'none';
        }, 3000);
      }
      triggerGroupToastCelebration(randDrink, positions, Math.max(2, positions.length));
      addChatMessage(
        currentSceneId,
        profile.name || 'Você',
        `🥃✨ Brindou uma dose de ${randDrink.label} com ${selectedNpc.name}! Tim-tim!`
      );
      setSelectedNpc(null);
    } else if (action === 'dance') {
      setPlayerEmote('forro');
      if (npcObj) {
        npcObj.emote = 'forro';
        npcObj.speechText = 'Bora dançar um forró! 🪗';
        npcObj.speechTimer = 4;
      }
      setSelectedNpc(null);
    }
  };

  const handleEstacaoParkAction = (ride: 'stage' | 'ferris' | 'carousel' | 'boteco') => {
    const eng = engineRef.current;
    eng.targetPos = null;
    if (ride === 'stage') {
      eng.playerPos.set(0, 1.0, -14.2);
      eng.playerRotY = 0;
      setPlayerEmote('forro');
      mpRef.current?.sendSyncDance('forro');
      eng.npcs.slice(0, 3).forEach((n, idx) => {
        n.pos.set(idx === 0 ? -3.0 : idx === 1 ? 3.0 : 5.4, 1.0, -13.9);
        n.mesh.position.copy(n.pos);
        n.mesh.rotation.y = 0;
        n.emote = idx % 2 === 0 ? 'forro' : 'piseiro';
        n.speechText = idx === 0 ? 'Estrobo e fogos no palco! ⚡🎆' : 'Bora dançar junto! 🪗🔥';
        n.speechTimer = 4.2;
      });
      eng.particles?.spawnBurst(eng.playerPos, 'confetti', 36);
      _fireworkPos.set(0, 8.6, -14.2);
      eng.particles?.spawnBurst(_fireworkPos, 'firework', 28);
      soundscape.playFireworkSfx();
      addChatMessage(
        'estacao',
        'Palco',
        '⚡🎆 SHOW NO PALCO! Luz estroboscópica e fogos automáticos ativados!',
        true
      );
    } else if (ride === 'ferris') {
      eng.playerPos.set(-9.2, 0, -1.5);
      eng.playerRotY = -Math.PI / 2;
      setPlayerEmote('happy');
      eng.particles?.spawnBurst(eng.playerPos, 'sparkle', 24);
      eng.playerSpeech = { text: 'Olha a vista da Roda-Gigante! 🎡✨', timer: 4 };
    } else if (ride === 'carousel') {
      eng.playerPos.set(8.2, 0, 2.5);
      eng.playerRotY = Math.PI / 2;
      setPlayerEmote('quadrilha');
      eng.particles?.spawnBurst(eng.playerPos, 'music', 22);
      eng.playerSpeech = { text: 'Carrossel girando demais! 🎠🎶', timer: 4 };
    } else if (ride === 'boteco') {
      setDockTab('boteco');
      setDockOpen(true);
    }
  };

  const handleVenueAction = () => {
    const eng = engineRef.current;
    if (currentSceneId === 'estacao') {
      handleEstacaoParkAction('stage');
    } else if (currentSceneId === 'bar') {
      setDockTab('boteco');
      setDockOpen(true);
    } else if (currentSceneId === 'partage') {
      setShowFittingRoom(true);
    } else if (currentSceneId === 'balada') {
      setDjMode((d) => !d);
      setPlayerEmote('disco');
      eng.npcs.forEach((n) => {
        n.emote = 'disco';
      });
      eng.particles?.spawnBurst(_djOrigin, 'neon', 42);
      addChatMessage('balada', 'DJ Moscool', '🪩 Pista liberada! Todo mundo dançando!', true);
    } else if (currentSceneId === 'cafe') {
      eng.playerPos.set(-1.35, 0, 3.5);
      eng.targetPos = null;
      eng.playerRotY = Math.PI / 2;
      setPlayerEmote('sit');
      eng.particles?.spawnBurst(eng.playerPos, 'heart', 18);
      addChatMessage('cafe', 'Café', '☕ Você sentou na Mesa de Bate-Papo!', true);
    }
  };

  const handleTeleportVenue = (venue: VenueDef) => {
    const eng = engineRef.current;
    setShowMapMenu(false);
    if (currentSceneId !== 'street') {
      switchScene('street', {
        x: venue.spawnOutside.x,
        z: venue.spawnOutside.z,
        label: venue.shortName,
        emoji: venue.emoji,
      });
    } else {
      eng.playerPos.set(venue.spawnOutside.x, 0, venue.spawnOutside.z);
      eng.playerRotY = venue.pos.z < 0 ? 0 : Math.PI;
      eng.targetPos = null;
      if (eng.clickMarker) eng.clickMarker.visible = false;
    }
  };

  const handleTeleportTown = (town: MunicipalityDef) => {
    const eng = engineRef.current;
    setShowMapMenu(false);
    if (currentSceneId !== 'street') {
      switchScene('street', {
        x: town.spawnPos.x,
        z: town.spawnPos.z,
        label: town.name,
        emoji: town.emoji,
      });
    } else {
      eng.playerPos.set(town.spawnPos.x, 0, town.spawnPos.z);
      eng.playerRotY = Math.PI;
      eng.targetPos = null;
      if (eng.clickMarker) eng.clickMarker.visible = false;
      setCurrentTownId(town.id);
      eng.particles?.spawnBurst(eng.playerPos, 'sparkle', 16);
      addChatMessage('street', 'Moscool', `🗺️ Chegou em ${town.name} (${town.tagline})!`, true);
    }
  };

  // People available for instant chat/interaction in the room
  const peopleDirectory = useMemo(() => {
    const npcsInView =
      currentSceneId === 'street'
        ? NPC_TEMPLATES.filter((n) => (n.homeTown || 'mossoro') === currentTownId)
        : NPC_TEMPLATES.slice(0, 6);
    const fallbackNpcs = npcsInView.length > 0 ? npcsInView : NPC_TEMPLATES.slice(0, 6);
    return {
      online: remotePeopleList,
      locals: fallbackNpcs,
    };
  }, [remotePeopleList, currentSceneId, currentTownId]);

  const privateThreadContacts = useMemo(() => {
    const allKnown = [...remotePeopleList, ...NPC_TEMPLATES];
    return allKnown.filter(
      (p) => (privateChats[p.id]?.length || 0) > 0 || (unreadPrivate[p.id] || 0) > 0
    );
  }, [remotePeopleList, privateChats, unreadPrivate]);

  // =========================================================================
  // RENDER: 1. MOSCOOL AVATAR CREATOR
  // =========================================================================
  if (screen === 'creator') {
    return (
      <AvatarCreatorScreen
        profile={profile}
        setProfile={setProfile}
        avatarConfig={avatarConfig}
        setAvatarConfig={setAvatarConfig}
        toggleAccessory={toggleAccessory}
        hasRewardAura={false}
        onEnterWorld={() => setScreen('world')}
      />
    );
  }

  // Drunk visual dizziness intensity (applied strictly to 3D canvas wrapper, HUD stays razor sharp!)
  const drunkVisualAlpha = drunkLevel >= 48 ? Math.min(1, (drunkLevel - 48) / 52) : 0;

  // =========================================================================
  // RENDER: 2. MOSCOOL 3D SOCIAL HANGOUT WORLD & CLEAN HUD
  // =========================================================================
  return (
    <div className="relative w-full h-screen min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* 3D Canvas Container (with subtle real drunk blur/warmth when embriagado!) */}
      <div
        ref={worldMountRef}
        className="fixed inset-0 w-full h-full transition-[filter] duration-500"
        style={
          drunkVisualAlpha > 0
            ? {
                filter: `blur(${(drunkVisualAlpha * 1.45).toFixed(2)}px) saturate(${(
                  1 +
                  drunkVisualAlpha * 0.28
                ).toFixed(2)})`,
              }
            : undefined
        }
      />

      {/* Real Drunk Dizzy Edge Vignette Overlay (pointer-events-none) */}
      {drunkVisualAlpha > 0 && (
        <div
          className="fixed inset-0 pointer-events-none z-[5] transition-opacity duration-500"
          style={{
            opacity: drunkVisualAlpha * 0.65,
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(217, 119, 6, 0.28) 82%, rgba(190, 24, 93, 0.35) 100%)',
          }}
        />
      )}

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 text-sm text-slate-200">
          Restaurando contexto WebGL 3D...
        </div>
      )}

      {/* CINEMA MODE EXIT PILL */}
      {cinemaMode && (
        <div className="fixed top-4 right-4 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSnapStudioPhoto()}
            className="px-3.5 py-2 rounded-xl bg-cyan-500/90 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-xl cursor-pointer"
          >
            📸 Foto [P]
          </button>
          <button
            type="button"
            onClick={() => setCinemaMode(false)}
            className="px-3.5 py-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/20 text-white font-semibold text-xs shadow-xl cursor-pointer"
          >
            Sair do Cinema [Z]
          </button>
        </div>
      )}

      {/* 3D Projected Nameplates & Speech Bubbles */}
      {!cinemaMode && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-10">
          {bubbles.map((b) => {
            const fl = FLAGS.find((f) => f.id === b.flag);
            return (
              <div
                key={b.id}
                style={{ left: `${b.x}px`, top: `${b.y}px` }}
                className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
              >
                {b.text && (
                  <div className="bubble-anim mb-1.5 max-w-[215px] bg-white text-slate-900 text-xs font-semibold px-3 py-1.5 rounded-2xl shadow-lg border border-slate-200 text-center leading-snug">
                    {b.text}
                  </div>
                )}
                {b.isPlayer ? (
                  <div className="px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow whitespace-nowrap bg-slate-950/80 border border-cyan-400/50 text-white backdrop-blur-sm">
                    {b.photoUrl && (
                      <img
                        src={b.photoUrl}
                        alt={b.name}
                        className="w-4 h-4 rounded-full object-cover ring-1 ring-cyan-300"
                      />
                    )}
                    {fl?.emoji && <span>{fl.emoji}</span>}
                    <span>{b.name}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (b.id.startsWith('plr_')) {
                        const rp = engineRef.current.remotePlayers.get(b.id);
                        if (rp) setSelectedNpc(remoteToCardTemplate(rp));
                        return;
                      }
                      const found = NPC_TEMPLATES.find((n) => n.id === b.id);
                      if (found) setSelectedNpc(found);
                    }}
                    className="pointer-events-auto cursor-pointer px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 shadow whitespace-nowrap bg-slate-950/75 hover:bg-cyan-600 text-slate-100 border border-white/15 backdrop-blur-sm transition"
                    title="Clique para conversar, abraçar, brindar ou pedir amizade"
                  >
                    {b.photoUrl && (
                      <img
                        src={b.photoUrl}
                        alt={b.name}
                        className="w-4 h-4 rounded-full object-cover ring-1 ring-cyan-300"
                      />
                    )}
                    {fl?.emoji && <span>{fl.emoji}</span>}
                    <span>{b.name}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!cinemaMode && (
        <>
          {/* TOP-CENTER: ONLY Live Notifications (Active Event / Stage Show / Friend Request) */}
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none max-w-[90vw]">
            {seasonalEvent?.active && (
              <div className="pointer-events-auto bg-slate-950/75 backdrop-blur-md border border-amber-400/50 px-3.5 py-1.5 rounded-2xl flex items-center gap-2.5 text-xs shadow-xl">
                <span>{seasonalEvent.emoji}</span>
                <span className="font-bold text-amber-200">
                  {seasonalEvent.title} ({seasonalEvent.secondsLeft}s)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerEmote('quadrilha');
                    mpRef.current?.sendSyncDance('quadrilha');
                  }}
                  className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                >
                  💃 Dançar
                </button>
              </div>
            )}

            {groupToastBanner && (
              <div className="pointer-events-auto bg-slate-950/80 backdrop-blur-md border border-amber-400/70 px-4 py-1.5 rounded-2xl flex items-center gap-2 text-xs font-bold text-amber-200 shadow-2xl">
                <span>{groupToastBanner.emoji}</span>
                <span>
                  TIM-TIM! Brinde de {groupToastBanner.drinkLabel} ({groupToastBanner.count} brindando juntos!)
                </span>
                <span>✨</span>
              </div>
            )}

            {currentSceneId === 'estacao' && stageShowDancers >= 2 && (
              <div className="pointer-events-auto bg-slate-950/75 backdrop-blur-md border border-fuchsia-400/60 px-3.5 py-1.5 rounded-2xl flex items-center gap-2 text-xs font-bold text-white shadow-xl">
                <span>⚡</span>
                <span>Show no Palco • {stageShowDancers} dançando juntos</span>
                <span>🎆</span>
              </div>
            )}

            {incomingFriendReq && (
              <div className="pointer-events-auto bg-slate-950/85 backdrop-blur-md border border-emerald-400/50 px-3.5 py-2 rounded-2xl flex items-center gap-2.5 text-xs shadow-2xl">
                <span>
                  🤝 <strong>{incomingFriendReq.fromName}</strong> quer ser seu amigo!
                </span>
                <button
                  type="button"
                  onClick={() => {
                    mpRef.current?.sendFriendAccept(incomingFriendReq.fromId);
                    setFriends((f) =>
                      f.includes(incomingFriendReq.fromId) ? f : [...f, incomingFriendReq.fromId]
                    );
                    setIncomingFriendReq(null);
                    soundscape.playWinFanfare();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] cursor-pointer"
                >
                  Aceitar
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingFriendReq(null)}
                  className="px-2 py-1 rounded-lg bg-white/10 text-slate-300 text-[11px] cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* TOP-LEFT: Ultra-Clean Location Pill + Collapsible Map Popover */}
          <div className="fixed top-3 left-3 z-20 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <div className="bg-slate-950/65 backdrop-blur-md border border-white/12 px-3 py-1.5 rounded-2xl flex items-center gap-2.5 shadow-lg">
                {profile.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.name}
                    className="w-7 h-7 rounded-full object-cover ring-1 ring-cyan-400 shrink-0"
                  />
                ) : (
                  <span className="text-lg leading-none">
                    {currentVenue ? currentVenue.emoji : currentTown.emoji}
                  </span>
                )}
                <div className="leading-tight">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>{currentVenue ? currentVenue.shortName : currentTown.name}</span>
                    <span className="text-[10px] font-semibold text-emerald-300">
                      • 🟢 {onlineCount}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {currentVenue ? 'Mossoró • Ambiente Social' : currentTown.roadLabel}
                  </div>
                </div>

                {currentVenue && (
                  <button
                    type="button"
                    onClick={() => switchScene('street')}
                    className="ml-1 px-2.5 py-1 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <DoorOpen size={13} />
                    <span>Sair</span>
                  </button>
                )}
              </div>

              {/* Collapsible Map / Travel Button (Keeps the 3D scene completely unobstructed!) */}
              <button
                type="button"
                onClick={() => setShowMapMenu((m) => !m)}
                className={`bg-slate-950/65 backdrop-blur-md border px-3 py-2 rounded-2xl flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer shadow-lg ${
                  showMapMenu
                    ? 'border-cyan-400/70 text-cyan-200'
                    : 'border-white/12 text-slate-100 hover:bg-slate-900/80'
                }`}
                title="Viajar para cidades do RN ou rolês de Mossoró"
              >
                <MapPin size={14} className="text-cyan-400" />
                <span className="hidden sm:inline">Mapa</span>
              </button>
            </div>

            {/* Collapsible Regional Map Popover */}
            {showMapMenu && (
              <div className="bg-slate-950/88 backdrop-blur-md border border-white/15 p-2.5 rounded-2xl w-60 shadow-2xl space-y-2">
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMapTab('towns')}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      mapTab === 'towns'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Cidades (6)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapTab('venues')}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      mapTab === 'venues'
                        ? 'bg-pink-500 text-white'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Rolês (5)
                  </button>
                </div>

                {mapTab === 'towns' ? (
                  <div className="space-y-1">
                    {MUNICIPALITIES.map((town) => (
                      <button
                        key={town.id}
                        type="button"
                        onClick={() => handleTeleportTown(town)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition cursor-pointer ${
                          currentSceneId === 'street' && currentTownId === town.id
                            ? 'bg-cyan-500/20 text-cyan-200'
                            : 'hover:bg-white/10 text-slate-200'
                        }`}
                      >
                        <span className="truncate">
                          {town.emoji} {town.shortName}
                        </span>
                        <Navigation size={11} className="text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {VENUES.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleTeleportVenue(v)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition cursor-pointer ${
                          currentSceneId === v.id
                            ? 'bg-pink-500/20 text-pink-200'
                            : 'hover:bg-white/10 text-slate-200'
                        }`}
                      >
                        <span className="truncate">
                          {v.emoji} {v.shortName}
                        </span>
                        <Navigation size={11} className="text-slate-400 shrink-0" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setShowMapMenu(false);
                        if (currentSceneId !== 'street') {
                          switchScene('street', {
                            x: 2.2,
                            z: 7.2,
                            label: 'Estátua do Vaqueiro',
                            emoji: '🤠',
                          });
                        } else {
                          const eng = engineRef.current;
                          eng.playerPos.set(2.2, 0, 7.2);
                          eng.playerRotY = Math.atan2(4.8 - 2.2, 3.8 - 7.2);
                          eng.camYaw = -0.58;
                          eng.camDist = 8.2;
                          eng.targetPos = null;
                        }
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between hover:bg-white/10 text-amber-200 transition cursor-pointer"
                    >
                      <span>🤠 Estátua do Vaqueiro</span>
                      <Navigation size={11} className="text-amber-400 shrink-0" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Minimal Contextual Venue Actions (Only when inside a venue!) */}
            {currentVenue?.id === 'estacao' ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleEstacaoParkAction('stage')}
                  className="bg-slate-950/65 backdrop-blur-md border border-white/12 hover:bg-white/15 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-amber-200 cursor-pointer"
                >
                  🎤 Palco
                </button>
                <button
                  type="button"
                  onClick={() => handleEstacaoParkAction('ferris')}
                  className="bg-slate-950/65 backdrop-blur-md border border-white/12 hover:bg-white/15 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-sky-200 cursor-pointer"
                >
                  🎡 Roda-Gigante
                </button>
                <button
                  type="button"
                  onClick={() => handleEstacaoParkAction('carousel')}
                  className="bg-slate-950/65 backdrop-blur-md border border-white/12 hover:bg-white/15 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-purple-200 cursor-pointer"
                >
                  🎠 Carrossel
                </button>
                <button
                  type="button"
                  onClick={() => handleEstacaoParkAction('boteco')}
                  className="bg-slate-950/65 backdrop-blur-md border border-amber-400/35 hover:bg-white/15 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-amber-300 cursor-pointer"
                >
                  🥃 Boteco
                </button>
              </div>
            ) : currentVenue ? (
              <button
                type="button"
                onClick={handleVenueAction}
                className="bg-slate-950/65 backdrop-blur-md border border-white/12 hover:bg-white/15 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold text-amber-200 w-fit cursor-pointer"
              >
                <span>{currentVenue.actionEmoji}</span>
                <span>
                  {currentVenue.id === 'bar'
                    ? 'Abrir Boteco (Cachaças & Comidas)'
                    : currentVenue.id === 'partage'
                    ? 'Abrir Guarda-Roupa'
                    : currentVenue.actionLabel}
                </span>
              </button>
            ) : null}
          </div>

          {/* TOP-RIGHT: Minimal Single-Row Utility Bar + Subtle Drunk Pill when Drinking */}
          <div className="fixed top-3 right-3 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 bg-slate-950/65 backdrop-blur-md border border-white/12 p-1 rounded-2xl shadow-lg">
              {/* Weather */}
              <div className="flex items-center gap-0.5 pr-1 border-r border-white/10">
                {Object.values(WEATHER_MODES).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWeather(w.id)}
                    title={w.label}
                    aria-label={w.label}
                    className={`w-7 h-7 rounded-xl text-xs flex items-center justify-center transition cursor-pointer ${
                      weather === w.id ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {w.emoji}
                  </button>
                ))}
              </div>

              {/* Radio */}
              <button
                type="button"
                onClick={() => {
                  const next = !radioOn;
                  setRadioOn(next);
                  soundscape.setEnabled(next);
                }}
                className={`px-2 h-7 rounded-xl text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                  radioOn
                    ? 'bg-emerald-500/90 text-slate-950'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
                title={radioOn ? `Desligar ${radioStation}` : 'Ligar Rádio Espacial'}
              >
                {radioOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                <span className="hidden md:inline max-w-[96px] truncate">
                  {radioOn ? radioStation : 'Rádio'}
                </span>
              </button>

              {/* Pro Photo Studio */}
              <button
                type="button"
                onClick={() => handleSnapStudioPhoto()}
                className="w-7 h-7 rounded-xl text-cyan-300 hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                title="Estúdio de Fotos (Zoom, DoF & Filtros Retrô) [P]"
                aria-label="Estúdio de Fotos"
              >
                <Camera size={15} />
              </button>

              {/* Edit Avatar */}
              <button
                type="button"
                onClick={() => setScreen('creator')}
                className="w-7 h-7 rounded-xl text-slate-200 hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                title="Editar Visual & Foto de Perfil"
                aria-label="Editar Visual"
              >
                <UserPen size={15} />
              </button>

              {/* Cinema Mode */}
              <button
                type="button"
                onClick={() => setCinemaMode(true)}
                className="w-7 h-7 rounded-xl text-slate-200 hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                title="Modo Cinema [Z]"
                aria-label="Modo Cinema"
              >
                <Clapperboard size={15} />
              </button>

              {/* Keyboard Help */}
              <button
                type="button"
                onClick={() => setShowKeyboardHelp(true)}
                className="w-7 h-7 rounded-xl text-slate-300 hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                title="Atalhos [H]"
                aria-label="Atalhos"
              >
                <Keyboard size={14} />
              </button>
            </div>

            {/* Subtle Embriaguez Indicator (ONLY visible after drinking cachaça!) */}
            {drunkLevel >= 20 && (
              <div className="bg-slate-950/75 backdrop-blur-md border border-amber-400/40 px-3 py-1.5 rounded-2xl flex items-center gap-2 text-xs shadow-lg">
                <span>{drunkStage.emoji}</span>
                <div className="leading-tight">
                  <div className="font-bold text-[11px]" style={{ color: drunkStage.color }}>
                    {drunkStage.label} ({drunkLevel}%)
                  </div>
                  <div className="w-20 h-1 rounded-full bg-white/10 mt-0.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${drunkLevel}%`, backgroundColor: drunkStage.color }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const cafe = BOTECO_DRINKS.find((d) => d.id === 'cafe');
                    if (cafe) consumeBotecoItem(cafe);
                  }}
                  className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 font-bold text-[10px] cursor-pointer"
                  title="Tomar Café Forte para baixar a embriaguez"
                >
                  ☕ Curar
                </button>
              </div>
            )}
          </div>

          {/* INTERACTIVE DOOR PROMPT */}
          {nearbyDoor && (
            <div className="fixed bottom-40 left-1/2 -translate-x-1/2 z-30">
              <button
                type="button"
                onClick={() =>
                  switchScene(
                    nearbyDoor.type === 'enter' && nearbyDoor.venue
                      ? nearbyDoor.venue.id
                      : 'street'
                  )
                }
                className="px-4 py-2.5 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-cyan-400/60 text-white font-bold text-xs shadow-2xl flex items-center gap-2 hover:bg-cyan-500 hover:text-slate-950 transition cursor-pointer whitespace-nowrap"
              >
                <span>🚪</span>
                <span>
                  {nearbyDoor.type === 'enter' && nearbyDoor.venue
                    ? `[E] Entrar em ${nearbyDoor.venue.shortName}`
                    : '[E] Sair para a Praça'}
                </span>
              </button>
            </div>
          )}

          {/* BOTTOM-LEFT: PROTAGONIST SOCIAL BATE-PAPO HUB */}
          <div className="fixed bottom-3 left-3 z-20 w-[315px] sm:w-[395px] flex flex-col gap-1.5">
            {chatOpen && (
              <div className="bg-slate-950/68 backdrop-blur-md border border-white/12 rounded-2xl p-2.5 flex flex-col gap-2 shadow-2xl">
                {/* Chat Header: Tabs + Social Status + Icebreaker */}
                <div className="flex items-center justify-between gap-1.5 border-b border-white/10 pb-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setChatChannel('public')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        chatChannel === 'public'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      💬 {currentVenue ? currentVenue.shortName : 'Bate-Papo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatChannel('private')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        chatChannel === 'private'
                          ? 'bg-pink-500 text-white'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span>🔒 Privado</span>
                      {totalUnreadPrivate > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px]">
                          {totalUnreadPrivate}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1 relative">
                    <button
                      type="button"
                      onClick={() => setShowStatusPicker((s) => !s)}
                      className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[10px] font-semibold text-slate-200 cursor-pointer"
                      title="Mudar seu humor/status social"
                    >
                      {activeStatusDef.badge}
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatOpen(false)}
                      className="px-1.5 py-1 rounded-lg text-slate-400 hover:text-white text-[11px] cursor-pointer"
                      title="Recolher bate-papo"
                    >
                      —
                    </button>

                    {showStatusPicker && (
                      <div className="absolute bottom-8 right-0 bg-slate-950/95 border border-white/15 rounded-xl p-1.5 w-44 shadow-2xl space-y-0.5 z-30">
                        <div className="text-[10px] text-slate-400 px-2 py-0.5 font-semibold">
                          Seu Status na Praça:
                        </div>
                        {SOCIAL_STATUSES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              setSocialStatus(st.id);
                              setShowStatusPicker(false);
                              engineRef.current.playerSpeech = {
                                text: `${st.emoji} ${st.label}!`,
                                timer: 3.0,
                              };
                            }}
                            className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center gap-2 cursor-pointer ${
                              socialStatus === st.id
                                ? 'bg-cyan-500/25 text-cyan-200 font-bold'
                                : 'hover:bg-white/10 text-slate-200'
                            }`}
                          >
                            <span>{st.emoji}</span>
                            <span>{st.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Chat Body: Public Feed OR Private Threads */}
                {chatChannel === 'public' ? (
                  <div
                    ref={chatScrollRef}
                    className="h-36 sm:h-44 overflow-y-auto custom-scroll space-y-1.5 text-xs pr-1"
                  >
                    {activeMessages.length === 0 && (
                      <div className="text-slate-400 italic text-[11px]">
                        Aperte [Enter] e puxe assunto com a galera!
                      </div>
                    )}
                    {activeMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={
                          msg.system
                            ? 'text-amber-300/90 text-[11px] leading-snug'
                            : 'text-slate-100 leading-snug'
                        }
                      >
                        {!msg.system && (
                          <span className="font-bold text-cyan-300">{msg.sender}: </span>
                        )}
                        <span>{msg.text}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-36 sm:h-44 overflow-y-auto custom-scroll space-y-1.5 pr-1">
                    {privateThreadContacts.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-[11px] px-3 gap-1.5">
                        <span>Nenhuma conversa privada ainda.</span>
                        <span>
                          Clique em qualquer pessoa no 3D ou em <strong>👥 Pessoas</strong> para
                          mandar áudio ou foto 1x!
                        </span>
                      </div>
                    ) : (
                      privateThreadContacts.map((person) => {
                        const msgs = privateChats[person.id] || [];
                        const last = msgs[msgs.length - 1];
                        const unread = unreadPrivate[person.id] || 0;
                        return (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => {
                              setActivePrivateNpc(person);
                              setUnreadPrivate((u) => ({ ...u, [person.id]: 0 }));
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/12 flex items-center justify-between gap-2 transition cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {person.id.startsWith('plr_') ? '🟢 ' : ''}
                                {person.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {last
                                  ? last.kind === 'voice'
                                    ? '🎤 Mensagem de voz'
                                    : last.kind === 'photo'
                                    ? '📸 Foto enviada'
                                    : last.text
                                  : 'Abrir conversa'}
                              </div>
                            </div>
                            {unread > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-pink-500 text-white text-[10px] font-bold shrink-0">
                                {unread}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                {/* Quick Social Reactions + Icebreaker Strip */}
                <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/10">
                  <div className="flex items-center gap-1">
                    {QUICK_REACTIONS.map((r) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => {
                          triggerEmote(r.emote);
                          engineRef.current.playerSpeech = { text: r.bubble, timer: 2.8 };
                          engineRef.current.particles?.spawnBurst(
                            engineRef.current.playerPos,
                            r.particle,
                            12
                          );
                        }}
                        title={r.label}
                        className="w-7 h-7 rounded-lg bg-white/6 hover:bg-white/18 text-sm flex items-center justify-center transition cursor-pointer"
                      >
                        {r.emoji}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={triggerIcebreaker}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500/25 to-pink-500/25 hover:from-amber-500/40 hover:to-pink-500/40 border border-amber-400/35 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                    title="Lançar uma pergunta divertida para puxar papo na praça!"
                  >
                    <Sparkles size={12} />
                    <span>Quebra-Gelo</span>
                  </button>
                </div>
              </div>
            )}

            {/* Chat Input Form */}
            <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
              {!chatOpen && (
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="bg-slate-950/70 backdrop-blur-md border border-white/12 p-2.5 rounded-xl text-white hover:bg-white/15 cursor-pointer relative"
                  title="Abrir Bate-Papo"
                  aria-label="Abrir Bate-Papo"
                >
                  <MessageCircle size={17} />
                  {totalUnreadPrivate > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-pink-500 text-[9px] font-bold flex items-center justify-center">
                      {totalUnreadPrivate}
                    </span>
                  )}
                </button>
              )}
              <input
                ref={chatInputRef}
                type="text"
                value={chatInput}
                onFocus={() => setChatFocused(true)}
                onBlur={() => setChatFocused(false)}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  drunkLevel >= 58
                    ? 'Fale no balão (sua voz sai embriagada 🥴)...'
                    : chatFocused
                    ? 'Digite e aperte Enter para enviar...'
                    : 'Aperte [Enter] para conversar...'
                }
                className={`flex-1 bg-slate-950/75 backdrop-blur-md border rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none transition ${
                  chatFocused
                    ? 'border-cyan-400 ring-1 ring-cyan-400'
                    : 'border-white/15 focus:border-cyan-400'
                }`}
              />
              <button
                type="submit"
                className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-pink-500 font-bold text-xs shadow-lg hover:brightness-110 cursor-pointer shrink-0"
              >
                Enviar
              </button>
            </form>
          </div>

          {/* BOTTOM-RIGHT: Clean Collapsible Social Dock (Boteco | Expressar | Animais | Pessoas) */}
          <div className="fixed bottom-3 right-3 z-20 flex flex-col items-end gap-1.5 max-w-[385px]">
            {dockOpen && (
              <div className="bg-slate-950/82 backdrop-blur-md border border-white/15 p-3 rounded-2xl w-[315px] sm:w-[365px] max-h-[260px] overflow-y-auto custom-scroll shadow-2xl">
                {/* 1. BOTECO: YPIÓCA, PITÚ, 51 + COMIDAS NORDESTINAS */}
                {dockTab === 'boteco' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setBotecoSubTab('drinks')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            botecoSubTab === 'drinks'
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          🥃 Bebidas &amp; Cachaças
                        </button>
                        <button
                          type="button"
                          onClick={() => setBotecoSubTab('foods')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            botecoSubTab === 'foods'
                              ? 'bg-orange-500 text-slate-950'
                              : 'text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          🥩 Comidas
                        </button>
                      </div>
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: drunkStage.color }}
                      >
                        {drunkStage.emoji} {drunkLevel}%
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {(botecoSubTab === 'drinks' ? BOTECO_DRINKS : BOTECO_FOODS).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => consumeBotecoItem(item)}
                          className="w-full px-2.5 py-2 rounded-xl bg-white/6 hover:bg-white/14 border border-white/8 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-lg shrink-0">{item.emoji}</span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {item.label}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                              item.drunkDelta > 0
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {item.kind === 'drink' ? 'Beber' : 'Comer'}
                          </span>
                        </button>
                      ))}
                    </div>

                    {botecoSubTab === 'drinks' && (
                      <div className="pt-2 border-t border-white/10">
                        <div className="text-[10px] text-slate-400 font-semibold mb-1.5">
                          Pagar uma rodada pra galera por perto:
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => buyRoundForEveryone('ypioca')}
                            className="py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                          >
                            🥃 Ypióca
                          </button>
                          <button
                            type="button"
                            onClick={() => buyRoundForEveryone('pitu')}
                            className="py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-[11px] font-bold text-rose-200 cursor-pointer"
                          >
                            🦞 Pitú
                          </button>
                          <button
                            type="button"
                            onClick={() => buyRoundForEveryone('c51')}
                            className="py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 cursor-pointer"
                          >
                            🍾 51
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. EXPRESSAR: DANÇAS & EMOÇÕES */}
                {dockTab === 'express' && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-xl w-fit">
                      <button
                        type="button"
                        onClick={() => setExpressSubTab('dances')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          expressSubTab === 'dances'
                            ? 'bg-pink-500 text-white'
                            : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        💃 Danças
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpressSubTab('emotions')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          expressSubTab === 'emotions'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        😄 Emoções
                      </button>
                    </div>

                    {expressSubTab === 'dances' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {DANCES.map((em) => (
                          <button
                            key={em.id}
                            type="button"
                            onClick={() => triggerEmote(em.id)}
                            className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                              playerEmote === em.id
                                ? 'bg-pink-500 text-white'
                                : 'bg-white/8 hover:bg-white/16 text-slate-100'
                            }`}
                          >
                            <span>{em.emoji}</span>
                            <span className="truncate">{em.label}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-1.5">
                        {EMOTIONS.map((em) => (
                          <button
                            key={em.id}
                            type="button"
                            onClick={() => triggerEmote(em.id)}
                            className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                              playerEmote === em.id
                                ? 'bg-cyan-500 text-slate-950'
                                : 'bg-white/8 hover:bg-white/16 text-slate-100'
                            }`}
                          >
                            <span>{em.emoji}</span>
                            <span className="truncate">{em.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. ANIMAIS: MONTARIAS & PETS */}
                {dockTab === 'mounts' && (
                  <div className="space-y-2.5">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold mb-1">
                        Montarias
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MOUNTS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => selectMount(m.id)}
                            className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                              avatarConfig.mount === m.id
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/8 hover:bg-white/16 text-slate-100'
                            }`}
                          >
                            <span>{m.emoji}</span>
                            <span className="truncate">{m.label.split(' ')[0]}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold mb-1">
                        Pet Companheiro
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {PETS.map((pet) => (
                          <button
                            key={pet.id}
                            type="button"
                            onClick={() => selectPet(pet.id)}
                            className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                              avatarConfig.pet === pet.id
                                ? 'bg-cyan-500 text-slate-950'
                                : 'bg-white/8 hover:bg-white/16 text-slate-100'
                            }`}
                          >
                            <span>{pet.emoji}</span>
                            <span className="truncate">{pet.label.split(' ')[0]}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. PESSOAS NA PRAÇA (CLICK TO INTERACT / PRIVATE CHAT) */}
                {dockTab === 'people' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-200">
                        Pessoas por Perto ({peopleDirectory.online.length + peopleDirectory.locals.length})
                      </span>
                      <span className="text-slate-400">
                        🤝 {friends.length} • ❤️ {matches.length}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {peopleDirectory.online.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedNpc(p)}
                          className="w-full px-2.5 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/30 flex items-center justify-between text-left transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-emerald-200 truncate">
                              🟢 {p.name}
                            </div>
                            <div className="text-[10px] text-slate-300 truncate">{p.bio}</div>
                          </div>
                          <span className="text-[10px] font-bold text-cyan-300 shrink-0">
                            Conversar
                          </span>
                        </button>
                      ))}

                      {peopleDirectory.locals.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedNpc(p)}
                          className="w-full px-2.5 py-2 rounded-xl bg-white/6 hover:bg-white/14 flex items-center justify-between text-left transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                              <span>{p.name}</span>
                              {friends.includes(p.id) && (
                                <span className="text-[10px] text-emerald-300">🤝</span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">{p.bio}</div>
                          </div>
                          <span className="text-[10px] font-semibold text-slate-300 shrink-0">
                            Interagir →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Compact Dock Pill Bar */}
            <div className="flex items-center gap-1 bg-slate-950/70 backdrop-blur-md border border-white/12 p-1 rounded-2xl shadow-xl">
              <button
                type="button"
                onClick={() => {
                  if (dockOpen && dockTab === 'boteco') setDockOpen(false);
                  else {
                    setDockTab('boteco');
                    setDockOpen(true);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  dockOpen && dockTab === 'boteco'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-amber-200 hover:bg-white/10'
                }`}
              >
                🥃 Boteco
              </button>
              <button
                type="button"
                onClick={() => {
                  if (dockOpen && dockTab === 'express') setDockOpen(false);
                  else {
                    setDockTab('express');
                    setDockOpen(true);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  dockOpen && dockTab === 'express'
                    ? 'bg-pink-500 text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                💃 Dançar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (dockOpen && dockTab === 'mounts') setDockOpen(false);
                  else {
                    setDockTab('mounts');
                    setDockOpen(true);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  dockOpen && dockTab === 'mounts'
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                🫏 Animais
              </button>
              <button
                type="button"
                onClick={() => {
                  if (dockOpen && dockTab === 'people') setDockOpen(false);
                  else {
                    setDockTab('people');
                    setDockOpen(true);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                  dockOpen && dockTab === 'people'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Users size={13} />
                <span>Pessoas</span>
              </button>
              {dockOpen && (
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-white/10 transition cursor-pointer"
                  aria-label="Recolher"
                >
                  <ChevronDown size={14} />
                </button>
              )}
              {!dockOpen && (
                <button
                  type="button"
                  onClick={() => setDockOpen(true)}
                  className="p-1.5 rounded-xl text-slate-400 hover:bg-white/10 transition cursor-pointer"
                  aria-label="Expandir"
                >
                  <ChevronUp size={14} />
                </button>
              )}
            </div>
          </div>

          {/* VIRTUAL JOYSTICK (Touch / Mobile) */}
          {isTouchDevice && (
            <div
              className="fixed bottom-24 left-6 z-20 w-24 h-24 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/15 flex items-center justify-center touch-none"
              onTouchMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const t = e.touches[0];
                const dx = t.clientX - (rect.left + rect.width / 2);
                const dy = t.clientY - (rect.top + rect.height / 2);
                const dist = Math.min(34, Math.hypot(dx, dy));
                const ang = Math.atan2(dy, dx);
                const kx = Math.cos(ang) * dist;
                const ky = Math.sin(ang) * dist;
                setJoyKnob({ x: kx, y: ky });
                joystickVecRef.current = { x: kx / 34, y: ky / 34 };
              }}
              onTouchEnd={() => {
                setJoyKnob({ x: 0, y: 0 });
                joystickVecRef.current = { x: 0, y: 0 };
              }}
            >
              <div
                className="w-10 h-10 rounded-full bg-white/40 shadow-lg"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
          )}
        </>
      )}

      {/* SOCIAL CARD MODAL */}
      {selectedNpc && (
        <SocialCardModal
          npc={selectedNpc}
          isRealPlayer={selectedNpc.id.startsWith('plr_')}
          friendStatus={getFriendStatus(selectedNpc.id)}
          isMatched={matches.includes(selectedNpc.id)}
          pokeCount={pokesByNpc[selectedNpc.id] || 0}
          unreadCount={unreadPrivate[selectedNpc.id] || 0}
          onClose={() => setSelectedNpc(null)}
          onAction={handleNpcAction}
        />
      )}

      {/* PRIVATE CHAT MODAL (Voice + View-Once 1x Photos + Pokes) */}
      {activePrivateNpc && (
        <PrivateChatModal
          npc={activePrivateNpc}
          friendStatus={getFriendStatus(activePrivateNpc.id)}
          messages={privateChats[activePrivateNpc.id] || []}
          onClose={() => setActivePrivateNpc(null)}
          onSendText={handleSendPrivateText}
          onSendVoice={handleSendPrivateVoice}
          onSendPhoto={handleSendPrivatePhoto}
          onConsumeViewOnce={handleConsumeViewOnce}
          onPoke={() => triggerPokeNpc(activePrivateNpc)}
          onRequestFriend={() => requestFriendNpc(activePrivateNpc)}
          onCaptureWorldPhoto={() => handleCaptureWorldPhoto(1.0)}
        />
      )}

      {/* FREE WARDROBE / PARTAGE BOUTIQUE MODAL */}
      {showFittingRoom && (
        <FittingRoomModal
          avatarConfig={avatarConfig}
          setAvatarConfig={setAvatarConfig}
          toggleAccessory={toggleAccessory}
          onClose={() => setShowFittingRoom(false)}
        />
      )}

      {/* PRO PHOTO STUDIO MODAL (Zoom, DoF Bokeh & Retro Filters) */}
      {showPhotoStudio && (
        <PhotoStudioModal
          latestPhoto={selectedPhoto}
          album={photoAlbum}
          zoom={photoZoom}
          onChangeZoom={setPhotoZoom}
          onSnapWithZoom={(z) => {
            setPhotoZoom(z);
            handleSnapStudioPhoto(z);
          }}
          onSelectPhoto={(photo) => setSelectedPhoto(photo)}
          onShareToChat={(caption) => {
            addChatMessage(currentSceneId, profile.name || 'Você', caption);
            mpRef.current?.sendChat(caption);
            engineRef.current.playerSpeech = { text: 'Postei uma foto nova! 📸✨', timer: 3.0 };
          }}
          onClose={() => setShowPhotoStudio(false)}
        />
      )}

      {/* KEYBOARD CONTROLS GUIDE MODAL */}
      {showKeyboardHelp && <KeyboardHelpModal onClose={() => setShowKeyboardHelp(false)} />}

      {/* DOOR / TRAVEL TRANSITION OVERLAY */}
      {transitioning && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col items-center justify-center gap-3 animate-fadeIn">
          <div className="text-6xl animate-bounce">{transitioning.emoji}</div>
          <div className="text-xl font-display font-extrabold text-white">
            {transitioning.label}
          </div>
        </div>
      )}
    </div>
  );
}
