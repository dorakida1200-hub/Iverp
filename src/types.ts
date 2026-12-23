import type * as THREE from 'three';
import type { CollectibleItem } from './three/collectibles';
import type { WorldAtmosphereRig } from './three/worldAtmosphere';

export type ScreenMode = 'creator' | 'world';
export type CreatorTab = 'identidade' | 'fantasia' | 'corpo' | 'montaria';
export type WeatherId = 'sun' | 'sunset' | 'night';
export type VenueId = 'estacao' | 'bar' | 'partage' | 'balada' | 'cafe';
export type SceneId = 'street' | VenueId;
export type BodyType = 'padrao' | 'atletico' | 'curvilineo' | 'slim';
export type HairStyleId =
  | 'curto'
  | 'franja_reta'
  | 'longo'
  | 'ondulado'
  | 'cacheado'
  | 'afro'
  | 'maria_chiquinha'
  | 'coque'
  | 'rabo_cavalo'
  | 'trancas'
  | 'moicano'
  | 'topete'
  | 'careca';
export type OutfitStyleId = 'casual' | 'balada' | 'streetwear' | 'elegante' | 'verao';

export type CuteOutfitId =
  | 'none'
  | 'jardineira'
  | 'vestidinho'
  | 'saia_junina'
  | 'moletom_bolso'
  | 'camisa_xadrez'
  | 'jaqueta_estrela'
  | 'capa_heroi'
  | 'pijama_nuvem'
  | 'praia_boia'
  | 'asa_fada'
  | 'smoking_gala'
  | 'coroa_junina';

export type CostumeCategory = 'animais' | 'nordeste' | 'classico' | 'raro';
export type CostumeId =
  | 'pinguim'
  | 'gato'
  | 'cachorro'
  | 'jumento'
  | 'sapo'
  | 'coelho'
  | 'urso'
  | 'raposa'
  | 'cangaceiro'
  | 'cacto'
  | 'sao_joao'
  | 'boi_reis'
  | 'pescador'
  | 'moletom'
  | 'dragao_sertao'
  | 'unicornio'
  | 'tatu_bola';

export type MountId =
  | 'none'
  | 'jumento'
  | 'cavalo'
  | 'cachorro'
  | 'gato'
  | 'bode'
  | 'jegue_dourado'
  | 'caramelo_turbo';
export type PetId = 'none' | 'cachorrinho' | 'gatinho' | 'jumentinho' | 'passarinho' | 'calango';

export type DanceId =
  | 'forro'
  | 'piseiro'
  | 'quadrilha'
  | 'brega_funk'
  | 'samba'
  | 'breakdance'
  | 'disco'
  | 'robot';

export type EmotionId =
  | 'happy'
  | 'love'
  | 'laugh'
  | 'sad'
  | 'cry'
  | 'angry'
  | 'surprised'
  | 'shy'
  | 'cool'
  | 'sleepy'
  | 'scared'
  | 'party'
  | 'wave'
  | 'kiss'
  | 'toast'
  | 'sit'
  | 'eat'
  | 'drink_gulp'
  | 'hug'
  | 'attack_swing'
  | 'attack_punch'
  | 'attack_kick'
  | 'attack_shoot'
  | 'hit_stun'
  | 'dead';

export type EmoteId = 'none' | DanceId | EmotionId;

export type WeaponId =
  | 'none'
  | 'porrete'
  | 'martelo'
  | 'peixeira'
  | 'taco'
  | 'garrafada'
  | 'chinelo'
  | 'estilingue'
  | 'pistola'
  | 'bomba';

export type ConsumableId =
  | 'none'
  | 'ypioca'
  | 'pitu'
  | 'c51'
  | 'agua_coco'
  | 'cafe'
  | 'carne_sol'
  | 'cuscuz'
  | 'pastel'
  | 'espetinho'
  | 'bolo';

export type SocialStatusId = 'chat' | 'drinks' | 'dance' | 'flirt' | 'chill';

export type PhotoFilterId =
  | 'original'
  | 'sepia_retro'
  | 'neon_cyberpunk'
  | 'sertao70'
  | 'kodak'
  | 'vhs'
  | 'pb_cinema'
  | 'polaroid'
  | 'neon_noite';

export type MissionId =
  | 'visit_3'
  | 'estacao_stage'
  | 'bar_drink'
  | 'first_match'
  | 'ride_animal'
  | 'visit_towns';

export type MunicipalityId =
  | 'mossoro'
  | 'tibau'
  | 'grossos'
  | 'assu'
  | 'passagem_de_pedra'
  | 'barauna';

export type FriendStatus = 'none' | 'pending' | 'friends';

export type RaceRouteId = 'tibau' | 'passagem_de_pedra' | 'assu';

export interface RaceCheckpoint {
  x: number;
  z: number;
  rotY: number;
}

export interface RaceRouteDef {
  id: RaceRouteId;
  name: string;
  emoji: string;
  desc: string;
  rewardCoins: number;
  startPos: { x: number; z: number; rotY: number };
  checkpoints: RaceCheckpoint[];
  boostPads: Array<{ x: number; z: number; rotY: number }>;
  obstacles: Array<{ x: number; z: number; r: number }>;
}

export interface RaceLeaderboardEntry {
  id: string;
  routeId: string;
  playerName: string;
  mountLabel: string;
  timeSec: number;
  date: string;
}

export interface DeliveryJobDef {
  id: 'melao_barauna' | 'sal_grossos';
  title: string;
  emoji: string;
  cargoLabel: string;
  pickupTown: MunicipalityId;
  pickupPos: { x: number; z: number };
  dropoffPos: { x: number; z: number };
  dropoffLabel: string;
  rewardCoins: number;
  timeBonusCoins: number;
  timeLimitSec: number;
}

export interface SeasonalEventState {
  active: boolean;
  eventId: 'cidade_junina' | 'pingo_mei_dia';
  title: string;
  subtitle: string;
  emoji: string;
  secondsLeft: number;
  nextEventIn: number;
  nextTitle: string;
}

export interface RemotePlayerState {
  id: string;
  room: SceneId;
  profile: PlayerProfile;
  avatar: AvatarConfig;
  x: number;
  z: number;
  rotY: number;
  emote: EmoteId;
  hasDrink: boolean;
  isMoving: boolean;
  isSprinting: boolean;
  weapon?: WeaponId;
  hp?: number;
  isDead?: boolean;
}

export interface RemotePlayerRuntime {
  id: string;
  profile: PlayerProfile;
  avatar: AvatarConfig;
  mesh: THREE.Group;
  mountMesh: THREE.Group | null;
  petMesh: THREE.Group | null;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  rotY: number;
  targetRotY: number;
  emote: EmoteId;
  hasDrink: boolean;
  isMoving: boolean;
  isSprinting: boolean;
  weapon: WeaponId;
  hp: number;
  isDead: boolean;
  speechText: string;
  speechTimer: number;
}

export interface PrivateMessage {
  id: string;
  sender: 'me' | 'npc' | 'system';
  senderName: string;
  timestamp: string;
  kind: 'text' | 'voice' | 'photo' | 'poke';
  text?: string;
  audioUrl?: string;
  audioDuration?: number;
  isSynthVoice?: boolean;
  imageUrl?: string;
  viewOnce?: boolean;
  viewed?: boolean;
  createdAtMs?: number;
}

export interface CuteOutfitDef {
  id: CuteOutfitId;
  label: string;
  emoji: string;
  desc: string;
  defaultColor: string;
  price?: number;
}

export interface FlagOption {
  id: string;
  label: string;
  emoji: string;
  color: string;
}

export interface LabelOption<T extends string = string> {
  id: T;
  label: string;
}

export interface AccessoryOption {
  id: string;
  label: string;
  emoji: string;
}

export interface CostumeDef {
  id: CostumeId;
  label: string;
  emoji: string;
  category: CostumeCategory;
  defaultColor: string;
  accentColor: string;
  bellyColor: string;
  shoeColor: string;
  price?: number;
}

export interface MountDef {
  id: MountId;
  label: string;
  emoji: string;
  speed: number;
  desc: string;
  seatHeight: number;
  price?: number;
}

export interface PetDef {
  id: PetId;
  label: string;
  emoji: string;
  desc: string;
}

export interface PlayerProfile {
  name: string;
  identity: string;
  pronouns: string;
  bio: string;
  flag: string;
  photoUrl?: string;
}

export interface AvatarConfig {
  costume: CostumeId;
  cuteOutfit?: CuteOutfitId;
  body: BodyType;
  skin: string;
  hairStyle: HairStyleId;
  hairColor: string;
  outfit: OutfitStyleId;
  topColor: string;
  bottomColor: string;
  shoeColor: string;
  accessories: string[];
  wink: boolean;
  mount: MountId;
  pet: PetId;
}

export interface VenueDef {
  id: VenueId;
  name: string;
  shortName: string;
  icon: string;
  emoji: string;
  color: string;
  pos: { x: number; z: number };
  doorPos: { x: number; z: number };
  spawnOutside: { x: number; z: number };
  spawnInside: { x: number; z: number };
  actionLabel: string;
  actionEmoji: string;
  vibe: string;
}

export interface MunicipalityDef {
  id: MunicipalityId;
  name: string;
  shortName: string;
  emoji: string;
  tagline: string;
  color: string;
  pos: { x: number; z: number };
  spawnPos: { x: number; z: number };
  radius: number;
  roadLabel: string;
}

export interface WeatherMode {
  id: WeatherId;
  label: string;
  emoji: string;
  sky: number;
  fog: number;
  ambient: number;
  groundFill: number;
  ambientInt: number;
  sunColor: number;
  sunInt: number;
  sunPos: [number, number, number];
  night: boolean;
}

export interface EmoteDef {
  id: Exclude<EmoteId, 'none'>;
  emoji: string;
  label: string;
  category: 'dance' | 'emotion';
  shortcut?: string;
}

export interface MissionDef {
  id: MissionId;
  title: string;
  desc: string;
  target: number;
}

export interface NpcTemplate {
  id: string;
  name: string;
  identity: string;
  pronouns: string;
  flag: string;
  bio: string;
  avatar: AvatarConfig;
  phrases: string[];
  homeTown?: MunicipalityId;
  photoUrl?: string;
}

export interface ChatMessage {
  id: number;
  sender: string;
  text: string;
  system?: boolean;
  createdAtMs: number;
}

export interface BubbleData {
  id: string;
  name: string;
  flag: string;
  text: string;
  x: number;
  y: number;
  isPlayer: boolean;
  photoUrl?: string;
  hp?: number;
  isDead?: boolean;
}

export interface NearbyDoor {
  type: 'enter' | 'exit';
  venue?: VenueDef;
}

export type Collider =
  | { x: number; z: number; r: number; hw?: undefined; hd?: undefined }
  | { x: number; z: number; hw: number; hd: number; r?: undefined };

export interface DoorEntry {
  venue: VenueDef;
  x: number;
  z: number;
  portalMesh: THREE.Mesh;
}

export interface SeatEntry {
  x: number;
  z: number;
  rotY: number;
}

export interface AmbientAnimal {
  mesh: THREE.Group;
  mountType: Exclude<MountId, 'none'>;
  homeX: number;
  homeZ: number;
  pos: THREE.Vector3;
  target: THREE.Vector3 | null;
  waitTimer: number;
}

export interface EnvironmentData {
  root: THREE.Group;
  colliders: Collider[];
  bounds: { hw: number; hd: number };
  doors?: DoorEntry[];
  lamps?: THREE.PointLight[];
  exitDoorPos?: { x: number; z: number };
  seats?: SeatEntry[];
  ledTiles?: THREE.Mesh[];
  discoLights?: THREE.PointLight[];
  waterDroplets?: THREE.Mesh[];
  windmills?: THREE.Object3D[];
  oceanWaves?: THREE.Mesh[];
  ambientAnimals?: AmbientAnimal[];
  ferrisWheel?: THREE.Object3D;
  ferrisGondolas?: THREE.Object3D[];
  carousel?: THREE.Object3D;
  pirateShip?: THREE.Object3D;
  discoBall?: THREE.Object3D;
  vaqueiroStatue?: THREE.Group;
  atmosphere?: WorldAtmosphereRig;
  collectibles?: CollectibleItem[];
  stageStrobes?: {
    lights: THREE.PointLight[];
    beams: THREE.Mesh[];
    pods: THREE.Mesh[];
  };
  bgColor?: number;
  fogColor?: number;
  fogDensity?: number;
}

export type AchievementId =
  | 'coin_hunter'
  | 'treasure_hunter'
  | 'rn_explorer'
  | 'stage_king'
  | 'highway_champ'
  | 'social_star'
  | 'photographer'
  | 'mossoro_tycoon';

export interface AchievementDef {
  id: AchievementId;
  emoji: string;
  title: string;
  desc: string;
  rewardCoins: number;
  rewardXp: number;
}

export interface ToastItem {
  id: number;
  emoji: string;
  title: string;
  subtitle: string;
  accent?: 'gold' | 'emerald' | 'pink' | 'cyan';
}

export interface PhotoSnapshot {
  id: string;
  dataUrl: string;
  locationLabel: string;
  timestamp: string;
}

export interface RadarSnapshot {
  px: number;
  pz: number;
  rotY: number;
  remotePlayers: Array<{ id: string; name: string; x: number; z: number }>;
  collectibles: Array<{ id: string; kind: 'coin' | 'chest'; x: number; z: number }>;
  checkpoint?: { x: number; z: number } | null;
  deliveryTarget?: { x: number; z: number; label: string } | null;
}

export interface AvatarFaceRig {
  normalEyes: THREE.Group;
  winkEyes: THREE.Group;
  happyEyes: THREE.Group;
  sadEyes: THREE.Group;
  angryEyes: THREE.Group;
  surprisedEyes: THREE.Group;
  sleepEyes: THREE.Group;
  loveEyes: THREE.Group;
  smileMouth: THREE.Mesh;
  sadMouth: THREE.Mesh;
  openMouth: THREE.Mesh;
}

export interface AvatarPivots {
  bodyRoot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  drink: THREE.Group;
  consumableProps?: Record<string, THREE.Group>;
  weaponProps?: Record<string, THREE.Group>;
  dizzyStars?: THREE.Group;
  koHalo?: THREE.Mesh;
  aura: THREE.Mesh | null;
  contactShadow: THREE.Mesh;
  faceRig: AvatarFaceRig;
  defaultWink: boolean;
}

export interface MountPivots {
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[];
  ears: THREE.Object3D[];
}

export interface AvatarAnimState {
  emote: EmoteId;
  isMoving: boolean;
  isSprinting?: boolean;
  isMounted?: boolean;
  jumpOffset?: number;
  hasDrink?: boolean;
  heldItem?: ConsumableId;
  weapon?: WeaponId;
  isDead?: boolean;
  drunkLevel?: number;
  windStrength?: number;
  windSwayX?: number;
  windSwayZ?: number;
}

export interface NpcRuntime {
  template: NpcTemplate;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  roamRadius: number;
  target: THREE.Vector3 | null;
  waitTimer: number;
  emote: EmoteId;
  hasDrink: boolean;
  heldItem?: ConsumableId;
  speechText: string;
  speechTimer: number;
}
