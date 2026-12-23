import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { VALID_WEAPON_IDS } from '../data/combatData';
import { DEFAULT_AVATAR, DEFAULT_PROFILE } from '../data/gameData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AvatarConfig,
  EmoteId,
  PlayerProfile,
  PrivateMessage,
  RemotePlayerState,
  SceneId,
  SocialStatusId,
  WeaponId,
} from '../types';

export type InteractionKind =
  | 'poke'
  | 'hug'
  | 'drink'
  | 'dance'
  | 'match'
  | 'friend_request'
  | 'friend_accept'
  | 'attack';

export interface OnlinePlayerSummary extends RemotePlayerState {
  socialStatus: SocialStatusId;
  lastSeenMs: number;
}

export interface DmThreadSummary {
  threadId: string;
  otherUid: string;
  lastSenderId: string;
  lastSenderName: string;
  lastPreview: string;
  updatedAtMs: number;
}

export interface IncomingInteractionEvent {
  id: string;
  fromId: string;
  fromName: string;
  kind: InteractionKind;
  payload: string;
  room: SceneId;
}

export interface FirebaseMultiplayerCallbacks {
  onOnlinePlayersChanged: (
    allOnlineOthers: OnlinePlayerSummary[],
    roomOthers: OnlinePlayerSummary[],
    totalOnlineCount: number
  ) => void;
  onRoomChatMessage: (msg: {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    kind: 'chat' | 'toast' | 'dance' | 'icebreaker';
    isLive: boolean;
    createdAtMs: number;
  }) => void;
  onInteractionReceived: (evt: IncomingInteractionEvent) => void;
  onDmThreadsChanged: (threads: DmThreadSummary[]) => void;
  onConnectionError?: (err: unknown) => void;
}

const VALID_ROOMS: ReadonlySet<string> = new Set<SceneId>([
  'street',
  'estacao',
  'bar',
  'partage',
  'balada',
  'cafe',
]);

const VALID_STATUSES: ReadonlySet<string> = new Set<SocialStatusId>([
  'chat',
  'drinks',
  'dance',
  'flirt',
  'chill',
]);

const STALE_PLAYER_MS = 95_000;
const MOVE_THROTTLE_MS = 1000;
const HEARTBEAT_MS = 25_000;
export const CHAT_MESSAGE_TTL_MS = 60_000;

export function getDmThreadId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function sanitizeRoom(room: string): SceneId {
  return VALID_ROOMS.has(room) ? (room as SceneId) : 'street';
}

export function sanitizeSocialStatus(status: string): SocialStatusId {
  return VALID_STATUSES.has(status) ? (status as SocialStatusId) : 'chat';
}

export function sanitizeWeapon(weapon: unknown): WeaponId {
  return typeof weapon === 'string' && VALID_WEAPON_IDS.has(weapon)
    ? (weapon as WeaponId)
    : 'none';
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

function normalizeRotY(rotY: number): number {
  if (!Number.isFinite(rotY)) return 0;
  let r = rotY % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return Math.round(clamp(r, -10, 10) * 100) / 100;
}

export function sanitizeAvatarForFirestore(raw: AvatarConfig): Record<string, unknown> {
  const merged = { ...DEFAULT_AVATAR, ...raw };
  return {
    costume: String(merged.costume || 'pinguim').slice(0, 32),
    cuteOutfit: String(merged.cuteOutfit || 'none').slice(0, 32),
    body: String(merged.body || 'padrao').slice(0, 24),
    skin: String(merged.skin || '#f6d5b8').slice(0, 16),
    hairStyle: String(merged.hairStyle || 'franja_reta').slice(0, 32),
    hairColor: String(merged.hairColor || '#4a3525').slice(0, 16),
    outfit: String(merged.outfit || 'casual').slice(0, 24),
    topColor: String(merged.topColor || '#38bdf8').slice(0, 16),
    bottomColor: String(merged.bottomColor || '#1e293b').slice(0, 16),
    shoeColor: String(merged.shoeColor || '#f97316').slice(0, 16),
    accessories: Array.isArray(merged.accessories)
      ? merged.accessories
          .filter((a): a is string => typeof a === 'string')
          .map((a) => a.slice(0, 32))
          .slice(0, 12)
      : [],
    wink: Boolean(merged.wink),
    mount: String(merged.mount || 'none').slice(0, 32),
    pet: String(merged.pet || 'none').slice(0, 32),
  };
}

export function sanitizeProfileFields(profile: PlayerProfile): {
  name: string;
  identity: string;
  pronouns: string;
  bio: string;
  flag: string;
  photoUrl: string;
} {
  const safePhoto =
    typeof profile.photoUrl === 'string' && profile.photoUrl.length <= 64000
      ? profile.photoUrl
      : '';
  return {
    name: (String(profile.name || '').trim() || 'Jogador').slice(0, 24),
    identity: String(profile.identity || 'Livre').slice(0, 32),
    pronouns: String(profile.pronouns || 'Elu/Delu').slice(0, 20),
    bio: String(profile.bio || '').slice(0, 60),
    flag: String(profile.flag || 'nordeste').slice(0, 24),
    photoUrl: safePhoto,
  };
}

export function formatTimestampHHMM(ts: unknown): string {
  const date = ts instanceof Timestamp ? ts.toDate() : new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export async function compressDataUrlForFirestore(
  dataUrl: string,
  maxDim = 480,
  quality = 0.72,
  maxBytes = 215000
): Promise<string> {
  if (dataUrl.length <= maxBytes && !dataUrl.startsWith('data:image/png')) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, maxBytes));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let out = canvas.toDataURL('image/jpeg', quality);
      if (out.length > maxBytes) {
        out = canvas.toDataURL('image/jpeg', 0.5);
      }
      if (out.length > maxBytes) {
        const smallCanvas = document.createElement('canvas');
        smallCanvas.width = Math.round(w * 0.65);
        smallCanvas.height = Math.round(h * 0.65);
        const sctx = smallCanvas.getContext('2d');
        if (sctx) {
          sctx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
          out = smallCanvas.toDataURL('image/jpeg', 0.55);
        }
      }
      resolve(out.length <= maxBytes ? out : '');
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export class FirebaseMultiplayerClient {
  private uid: string;
  private callbacks: FirebaseMultiplayerCallbacks;
  private currentRoom: SceneId = 'street';
  private profileName = 'Jogador';
  private socialStatus: SocialStatusId = 'chat';
  private weapon: WeaponId = 'none';
  private hp = 100;
  private isDead = false;

  private unsubPlayers: Unsubscribe | null = null;
  private unsubRoomChat: Unsubscribe | null = null;
  private unsubInteractions: Unsubscribe | null = null;
  private unsubDmThreads: Unsubscribe | null = null;
  private heartbeatTimer: number | null = null;
  private stalePruneTimer: number | null = null;

  private lastPlayersDocs: OnlinePlayerSummary[] = [];
  private seenRoomMsgIds = new Set<string>();
  private roomMsgExpiryTimers = new Map<string, number>();
  private roomChatInitialLoaded = false;
  private handledInteractionIds = new Set<string>();
  private ensuredRooms = new Set<SceneId>();

  private playerDocReady = false;
  private lastWriteAt = 0;
  private lastSentState = {
    x: 0,
    z: 8,
    rotY: 0,
    emote: 'none',
    hasDrink: false,
    isMoving: false,
    isSprinting: false,
  };
  private pendingMoveState: {
    x: number;
    z: number;
    rotY: number;
    emote: EmoteId;
    hasDrink: boolean;
    isMoving: boolean;
    isSprinting: boolean;
  } | null = null;
  private flushMoveTimer: number | null = null;
  private disconnected = false;

  constructor(uid: string, callbacks: FirebaseMultiplayerCallbacks) {
    this.uid = uid;
    this.callbacks = callbacks;
  }

  private async ensureRoomExists(roomId: SceneId): Promise<void> {
    if (this.ensuredRooms.has(roomId)) return;
    const roomRef = doc(db, 'rooms', roomId);
    try {
      const snap = await getDoc(roomRef);
      if (!snap.exists()) {
        await setDoc(roomRef, {
          roomId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      this.ensuredRooms.add(roomId);
    } catch (error) {
      // If another client created it concurrently, mark ensured and continue
      if (error instanceof Error && error.message.includes('already exists')) {
        this.ensuredRooms.add(roomId);
        return;
      }
      console.warn('ensureRoomExists warning:', error);
    }
  }

  async connect(initial: {
    room: SceneId;
    profile: PlayerProfile;
    avatar: AvatarConfig;
    socialStatus: SocialStatusId;
    x: number;
    z: number;
    rotY: number;
  }): Promise<void> {
    this.disconnected = false;
    this.currentRoom = sanitizeRoom(initial.room);
    this.socialStatus = sanitizeSocialStatus(initial.socialStatus);
    const pFields = sanitizeProfileFields(initial.profile);
    this.profileName = pFields.name;

    const sx = Math.round(clamp(initial.x, -210, 210) * 100) / 100;
    const sz = Math.round(clamp(initial.z, -210, 210) * 100) / 100;
    const srot = normalizeRotY(initial.rotY);

    this.lastSentState = {
      x: sx,
      z: sz,
      rotY: srot,
      emote: 'none',
      hasDrink: false,
      isMoving: false,
      isSprinting: false,
    };

    const playerRef = doc(db, 'players', this.uid);
    try {
      const existingSnap = await getDoc(playerRef);
      if (!existingSnap.exists()) {
        await setDoc(playerRef, {
          uid: this.uid,
          online: true,
          room: this.currentRoom,
          x: sx,
          z: sz,
          rotY: srot,
          emote: 'none',
          hasDrink: false,
          isMoving: false,
          isSprinting: false,
          socialStatus: this.socialStatus,
          weapon: this.weapon,
          hp: this.hp,
          isDead: this.isDead,
          ...pFields,
          avatar: sanitizeAvatarForFirestore(initial.avatar),
          createdAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
        });
      } else {
        await updateDoc(playerRef, {
          online: true,
          room: this.currentRoom,
          x: sx,
          z: sz,
          rotY: srot,
          emote: 'none',
          hasDrink: false,
          isMoving: false,
          isSprinting: false,
          socialStatus: this.socialStatus,
          weapon: this.weapon,
          hp: this.hp,
          isDead: this.isDead,
          ...pFields,
          avatar: sanitizeAvatarForFirestore(initial.avatar),
          lastSeenAt: serverTimestamp(),
        });
      }
      this.playerDocReady = true;
      this.lastWriteAt = performance.now();
    } catch (error) {
      this.callbacks.onConnectionError?.(error);
      handleFirestoreError(error, OperationType.WRITE, `players/${this.uid}`);
    }

    if (this.disconnected) return;

    await this.ensureRoomExists(this.currentRoom);
    if (this.disconnected) return;

    this.subscribeOnlinePlayers();
    this.subscribeRoomChat(this.currentRoom);
    this.subscribeInteractions();
    this.subscribeDmThreads();

    // Heartbeat keeps lastSeenAt fresh so other players know we are still live
    this.heartbeatTimer = window.setInterval(() => {
      if (this.disconnected || !this.playerDocReady) return;
      void updateDoc(doc(db, 'players', this.uid), {
        online: true,
        lastSeenAt: serverTimestamp(),
      }).catch(() => {});
    }, HEARTBEAT_MS);

    // Periodically filter out stale disconnected tabs without extra Firestore reads
    this.stalePruneTimer = window.setInterval(() => {
      if (this.disconnected) return;
      this.emitFilteredPlayers();
    }, 15_000);

    window.addEventListener('pagehide', this.handleWindowUnload);
    window.addEventListener('beforeunload', this.handleWindowUnload);
  }

  private handleWindowUnload = (): void => {
    if (!this.playerDocReady) return;
    void updateDoc(doc(db, 'players', this.uid), {
      online: false,
      isMoving: false,
      lastSeenAt: serverTimestamp(),
    }).catch(() => {});
  };

  private emitFilteredPlayers(): void {
    const now = Date.now();
    const activeOthers = this.lastPlayersDocs.filter(
      (p) => p.id !== this.uid && now - p.lastSeenMs <= STALE_PLAYER_MS
    );
    const roomOthers = activeOthers.filter((p) => p.room === this.currentRoom);
    this.callbacks.onOnlinePlayersChanged(activeOthers, roomOthers, activeOthers.length + 1);
  }

  private subscribeOnlinePlayers(): void {
    this.unsubPlayers?.();
    const q = query(collection(db, 'players'), where('online', '==', true), limit(50));
    this.unsubPlayers = onSnapshot(
      q,
      (snap) => {
        const list: OnlinePlayerSummary[] = [];
        const now = Date.now();
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const ts = d.lastSeenAt instanceof Timestamp ? d.lastSeenAt.toMillis() : now;
          const profile: PlayerProfile = {
            name: String(d.name || 'Jogador'),
            identity: String(d.identity || 'Livre'),
            pronouns: String(d.pronouns || 'Elu/Delu'),
            bio: String(d.bio || 'Online no Moscool!'),
            flag: String(d.flag || 'nordeste'),
            photoUrl: typeof d.photoUrl === 'string' && d.photoUrl.length > 0 ? d.photoUrl : undefined,
          };
          const avatar: AvatarConfig = {
            ...DEFAULT_AVATAR,
            ...(d.avatar && typeof d.avatar === 'object' ? (d.avatar as Partial<AvatarConfig>) : {}),
          };
          list.push({
            id: docSnap.id,
            room: sanitizeRoom(String(d.room || 'street')),
            profile,
            avatar,
            x: Number(d.x) || 0,
            z: Number(d.z) || 8,
            rotY: Number(d.rotY) || 0,
            emote: (String(d.emote || 'none') as EmoteId) || 'none',
            hasDrink: Boolean(d.hasDrink),
            isMoving: Boolean(d.isMoving),
            isSprinting: Boolean(d.isSprinting),
            weapon: sanitizeWeapon(d.weapon),
            hp: typeof d.hp === 'number' ? clamp(Math.round(d.hp), 0, 100) : 100,
            isDead: Boolean(d.isDead),
            socialStatus: sanitizeSocialStatus(String(d.socialStatus || 'chat')),
            lastSeenMs: ts,
          });
        });
        this.lastPlayersDocs = list;
        this.emitFilteredPlayers();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'players');
      }
    );
  }

  private clearRoomMsgTimers(): void {
    this.roomMsgExpiryTimers.forEach((timerId) => window.clearTimeout(timerId));
    this.roomMsgExpiryTimers.clear();
  }

  private subscribeRoomChat(roomId: SceneId): void {
    this.unsubRoomChat?.();
    this.clearRoomMsgTimers();
    this.seenRoomMsgIds.clear();
    this.roomChatInitialLoaded = false;

    const q = query(
      collection(db, 'rooms', roomId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    this.unsubRoomChat = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const isLive = this.roomChatInitialLoaded;
        const docs = [...snap.docs].reverse();
        docs.forEach((docSnap) => {
          const d = docSnap.data();
          const createdAtMs =
            d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : now;
          const ageMs = now - createdAtMs;

          // Immediately purge any comment that already passed 1 minute
          if (ageMs >= CHAT_MESSAGE_TTL_MS) {
            void deleteDoc(docSnap.ref).catch(() => {});
            return;
          }

          // Schedule automatic Firestore deletion once the comment hits 1 minute
          if (!this.roomMsgExpiryTimers.has(docSnap.id)) {
            const delayMs = Math.max(500, CHAT_MESSAGE_TTL_MS - ageMs + 400);
            const timerId = window.setTimeout(() => {
              this.roomMsgExpiryTimers.delete(docSnap.id);
              void deleteDoc(docSnap.ref).catch(() => {});
            }, delayMs);
            this.roomMsgExpiryTimers.set(docSnap.id, timerId);
          }

          if (this.seenRoomMsgIds.has(docSnap.id)) return;
          this.seenRoomMsgIds.add(docSnap.id);

          const senderId = String(d.senderId || '');
          // Skip our own live echo (already rendered optimistically)
          if (isLive && senderId === this.uid) return;
          this.callbacks.onRoomChatMessage({
            id: docSnap.id,
            senderId,
            senderName: String(d.senderName || 'Jogador'),
            text: String(d.text || ''),
            kind: (d.kind as 'chat' | 'toast' | 'dance' | 'icebreaker') || 'chat',
            isLive,
            createdAtMs,
          });
        });
        this.roomChatInitialLoaded = true;
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/messages`);
      }
    );
  }

  private subscribeInteractions(): void {
    this.unsubInteractions?.();
    const q = query(
      collection(db, 'players', this.uid, 'interactions'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    this.unsubInteractions = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const docSnap = change.doc;
          if (this.handledInteractionIds.has(docSnap.id)) return;
          this.handledInteractionIds.add(docSnap.id);

          const d = docSnap.data();
          const createdMs = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : now;
          // Delete consumed interaction so it never replays on reload
          void deleteDoc(docSnap.ref).catch(() => {});

          // Ignore very stale interactions (> 5 minutes old) except friend requests
          const kind = String(d.kind || 'poke') as InteractionKind;
          if (kind !== 'friend_request' && now - createdMs > 300_000) return;

          this.callbacks.onInteractionReceived({
            id: docSnap.id,
            fromId: String(d.fromId || ''),
            fromName: String(d.fromName || 'Jogador'),
            kind,
            payload: String(d.payload || ''),
            room: sanitizeRoom(String(d.room || 'street')),
          });
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `players/${this.uid}/interactions`);
      }
    );
  }

  private subscribeDmThreads(): void {
    this.unsubDmThreads?.();
    const q = query(
      collection(db, 'dmThreads'),
      where('participantIds', 'array-contains', this.uid),
      limit(30)
    );
    this.unsubDmThreads = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const list: DmThreadSummary[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const participants = Array.isArray(d.participantIds) ? (d.participantIds as string[]) : [];
          const otherUid = participants.find((id) => id !== this.uid) || '';
          if (!otherUid) return;
          const updatedAtMs =
            d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : now;
          if (now - updatedAtMs >= CHAT_MESSAGE_TTL_MS) return;
          list.push({
            threadId: docSnap.id,
            otherUid,
            lastSenderId: String(d.lastSenderId || ''),
            lastSenderName: String(d.lastSenderName || 'Jogador'),
            lastPreview: String(d.lastPreview || ''),
            updatedAtMs,
          });
        });
        list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        this.callbacks.onDmThreadsChanged(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'dmThreads');
      }
    );
  }

  sendMove(state: {
    x: number;
    z: number;
    rotY: number;
    emote: EmoteId;
    hasDrink: boolean;
    weapon?: WeaponId;
    hp?: number;
    isDead?: boolean;
    isMoving: boolean;
    isSprinting: boolean;
    force?: boolean;
  }): void {
    if (this.disconnected || !this.playerDocReady) return;

    const sx = Math.round(clamp(state.x, -210, 210) * 100) / 100;
    const sz = Math.round(clamp(state.z, -210, 210) * 100) / 100;
    const srot = normalizeRotY(state.rotY);
    const emote = (String(state.emote || 'none').slice(0, 24) as EmoteId) || 'none';

    let combatChanged = false;
    if (state.weapon !== undefined) {
      const nextWeapon = sanitizeWeapon(state.weapon);
      if (nextWeapon !== this.weapon) {
        this.weapon = nextWeapon;
        combatChanged = true;
      }
    }
    if (state.hp !== undefined) {
      const nextHp = clamp(Math.round(state.hp), 0, 100);
      if (nextHp !== this.hp) {
        this.hp = nextHp;
        combatChanged = true;
      }
    }
    if (state.isDead !== undefined) {
      const nextDead = Boolean(state.isDead);
      if (nextDead !== this.isDead) {
        this.isDead = nextDead;
        combatChanged = true;
      }
    }

    const distChanged = Math.hypot(sx - this.lastSentState.x, sz - this.lastSentState.z) > 0.2;
    const rotChanged = Math.abs(srot - this.lastSentState.rotY) > 0.2;
    const flagsChanged =
      emote !== this.lastSentState.emote ||
      state.hasDrink !== this.lastSentState.hasDrink ||
      state.isMoving !== this.lastSentState.isMoving ||
      state.isSprinting !== this.lastSentState.isSprinting ||
      combatChanged;

    if (!state.force && !distChanged && !rotChanged && !flagsChanged) return;

    this.pendingMoveState = {
      x: sx,
      z: sz,
      rotY: srot,
      emote,
      hasDrink: state.hasDrink,
      isMoving: state.isMoving,
      isSprinting: state.isSprinting,
    };

    const now = performance.now();
    const elapsed = now - this.lastWriteAt;
    if (elapsed >= MOVE_THROTTLE_MS) {
      this.flushPendingMove();
    } else if (this.flushMoveTimer === null) {
      this.flushMoveTimer = window.setTimeout(() => {
        this.flushMoveTimer = null;
        this.flushPendingMove();
      }, Math.max(120, MOVE_THROTTLE_MS - elapsed));
    }
  }

  private flushPendingMove(): void {
    if (this.disconnected || !this.playerDocReady || !this.pendingMoveState) return;
    const next = this.pendingMoveState;
    this.pendingMoveState = null;
    this.lastWriteAt = performance.now();
    this.lastSentState = { ...next };

    void updateDoc(doc(db, 'players', this.uid), {
      online: true,
      room: this.currentRoom,
      x: next.x,
      z: next.z,
      rotY: next.rotY,
      emote: next.emote,
      hasDrink: next.hasDrink,
      isMoving: next.isMoving,
      isSprinting: next.isSprinting,
      socialStatus: this.socialStatus,
      weapon: this.weapon,
      hp: this.hp,
      isDead: this.isDead,
      lastSeenAt: serverTimestamp(),
    }).catch(() => {});
  }

  sendCombatState(state: {
    weapon?: WeaponId;
    hp?: number;
    isDead?: boolean;
    emote?: EmoteId;
  }): void {
    if (state.weapon !== undefined) this.weapon = sanitizeWeapon(state.weapon);
    if (state.hp !== undefined) this.hp = clamp(Math.round(state.hp), 0, 100);
    if (state.isDead !== undefined) this.isDead = Boolean(state.isDead);
    if (this.disconnected || !this.playerDocReady) return;

    this.lastWriteAt = performance.now();
    const patch: Record<string, unknown> = {
      weapon: this.weapon,
      hp: this.hp,
      isDead: this.isDead,
      lastSeenAt: serverTimestamp(),
    };
    if (state.emote !== undefined) {
      patch.emote = String(state.emote).slice(0, 24) || 'none';
    }
    void updateDoc(doc(db, 'players', this.uid), patch).catch(() => {});
  }

  async sendRoomChange(room: SceneId, x: number, z: number): Promise<void> {
    if (this.disconnected || !this.playerDocReady) return;
    const safeRoom = sanitizeRoom(room);
    this.currentRoom = safeRoom;
    await this.ensureRoomExists(safeRoom);
    if (this.disconnected) return;

    const sx = Math.round(clamp(x, -210, 210) * 100) / 100;
    const sz = Math.round(clamp(z, -210, 210) * 100) / 100;
    this.lastSentState = {
      ...this.lastSentState,
      x: sx,
      z: sz,
      emote: 'none',
      isMoving: false,
      isSprinting: false,
    };
    this.lastWriteAt = performance.now();

    try {
      await updateDoc(doc(db, 'players', this.uid), {
        online: true,
        room: safeRoom,
        x: sx,
        z: sz,
        emote: 'none',
        isMoving: false,
        isSprinting: false,
        lastSeenAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `players/${this.uid}`);
    }

    this.subscribeRoomChat(safeRoom);
    this.emitFilteredPlayers();
  }

  async sendAvatarUpdate(
    profile: PlayerProfile,
    avatar: AvatarConfig,
    socialStatus?: SocialStatusId
  ): Promise<void> {
    if (this.disconnected || !this.playerDocReady) return;
    const pFields = sanitizeProfileFields(profile);
    this.profileName = pFields.name;
    if (socialStatus) {
      this.socialStatus = sanitizeSocialStatus(socialStatus);
    }
    this.lastWriteAt = performance.now();
    try {
      await updateDoc(doc(db, 'players', this.uid), {
        ...pFields,
        avatar: sanitizeAvatarForFirestore(avatar),
        socialStatus: this.socialStatus,
        lastSeenAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `players/${this.uid}`);
    }
  }

  async sendChat(
    text: string,
    kind: 'chat' | 'toast' | 'dance' | 'icebreaker' = 'chat'
  ): Promise<void> {
    if (this.disconnected || !this.playerDocReady) return;
    const clean = text.trim().slice(0, 180);
    if (!clean) return;
    await this.ensureRoomExists(this.currentRoom);
    try {
      await addDoc(collection(db, 'rooms', this.currentRoom, 'messages'), {
        senderId: this.uid,
        senderName: this.profileName.slice(0, 24) || 'Jogador',
        room: this.currentRoom,
        text: clean,
        kind,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${this.currentRoom}/messages`);
    }
  }

  async sendInteraction(
    toId: string,
    kind: InteractionKind,
    payload = ''
  ): Promise<void> {
    if (this.disconnected || !this.playerDocReady) return;
    if (!toId || toId === this.uid) return;
    try {
      await addDoc(collection(db, 'players', toId, 'interactions'), {
        fromId: this.uid,
        fromName: this.profileName.slice(0, 24) || 'Jogador',
        toId,
        kind,
        payload: String(payload || '').slice(0, 64),
        room: this.currentRoom,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `players/${toId}/interactions`);
    }
  }

  subscribeDmMessages(
    otherUid: string,
    onMessages: (msgs: PrivateMessage[]) => void
  ): Unsubscribe {
    const threadId = getDmThreadId(this.uid, otherUid);
    const q = query(
      collection(db, 'dmThreads', threadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const dmExpiryTimers = new Map<string, number>();

    const unsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const list: PrivateMessage[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const createdAtMs =
            d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : now;
          const ageMs = now - createdAtMs;

          // Delete expired DM comments immediately and keep them out of the feed
          if (ageMs >= CHAT_MESSAGE_TTL_MS) {
            void deleteDoc(docSnap.ref).catch(() => {});
            return;
          }

          if (!dmExpiryTimers.has(docSnap.id)) {
            const delayMs = Math.max(500, CHAT_MESSAGE_TTL_MS - ageMs + 400);
            const timerId = window.setTimeout(() => {
              dmExpiryTimers.delete(docSnap.id);
              void deleteDoc(docSnap.ref).catch(() => {});
            }, delayMs);
            dmExpiryTimers.set(docSnap.id, timerId);
          }

          const senderId = String(d.senderId || '');
          list.push({
            id: docSnap.id,
            sender: senderId === this.uid ? 'me' : 'npc',
            senderName: String(d.senderName || 'Jogador'),
            timestamp: formatTimestampHHMM(d.createdAt),
            kind: (d.kind as PrivateMessage['kind']) || 'text',
            text: typeof d.text === 'string' ? d.text : undefined,
            audioUrl: typeof d.audioUrl === 'string' && d.audioUrl ? d.audioUrl : undefined,
            audioDuration: typeof d.audioDuration === 'number' ? d.audioDuration : undefined,
            isSynthVoice: typeof d.isSynthVoice === 'boolean' ? d.isSynthVoice : undefined,
            imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
            viewOnce: Boolean(d.viewOnce),
            viewed: Boolean(d.viewed),
            createdAtMs,
          });
        });
        onMessages(list);
      },
      (error) => {
        // Thread may not exist yet before first message — silently treat as empty thread
        if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
          onMessages([]);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, `dmThreads/${threadId}/messages`);
      }
    );

    return () => {
      dmExpiryTimers.forEach((timerId) => window.clearTimeout(timerId));
      dmExpiryTimers.clear();
      unsub();
    };
  }

  async sendDmMessage(
    otherUid: string,
    msg: {
      kind: 'text' | 'voice' | 'photo' | 'poke';
      text?: string;
      audioUrl?: string;
      audioDuration?: number;
      isSynthVoice?: boolean;
      imageUrl?: string;
      viewOnce?: boolean;
    }
  ): Promise<void> {
    if (this.disconnected || !this.playerDocReady || !otherUid || otherUid === this.uid) return;
    const threadId = getDmThreadId(this.uid, otherUid);
    const participants = this.uid < otherUid ? [this.uid, otherUid] : [otherUid, this.uid];

    const preview =
      msg.kind === 'photo'
        ? msg.viewOnce
          ? '🔒 Foto (1x)'
          : '📸 Foto'
        : msg.kind === 'voice'
        ? '🎙️ Áudio de voz'
        : msg.kind === 'poke'
        ? '👉 Cutucou!'
        : (msg.text || '').slice(0, 95);

    const threadRef = doc(db, 'dmThreads', threadId);
    try {
      const snap = await getDoc(threadRef);
      if (!snap.exists()) {
        await setDoc(threadRef, {
          participantIds: participants,
          lastSenderId: this.uid,
          lastSenderName: this.profileName.slice(0, 24) || 'Jogador',
          lastPreview: preview.slice(0, 100),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(threadRef, {
          lastSenderId: this.uid,
          lastSenderName: this.profileName.slice(0, 24) || 'Jogador',
          lastPreview: preview.slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `dmThreads/${threadId}`);
    }

    const payload: Record<string, unknown> = {
      senderId: this.uid,
      senderName: this.profileName.slice(0, 24) || 'Jogador',
      kind: msg.kind,
      createdAt: serverTimestamp(),
    };
    if (msg.text !== undefined) payload.text = msg.text.slice(0, 400);
    if (msg.audioUrl !== undefined && msg.audioUrl.length <= 238000) {
      payload.audioUrl = msg.audioUrl;
    }
    if (msg.audioDuration !== undefined) {
      payload.audioDuration = clamp(msg.audioDuration, 0, 30);
    }
    if (msg.isSynthVoice !== undefined) payload.isSynthVoice = Boolean(msg.isSynthVoice);
    if (msg.imageUrl !== undefined) {
      const compressed = await compressDataUrlForFirestore(msg.imageUrl, 480, 0.72, 225000);
      if (compressed) payload.imageUrl = compressed;
    }
    if (msg.viewOnce !== undefined) {
      payload.viewOnce = Boolean(msg.viewOnce);
      payload.viewed = false;
    }

    try {
      await addDoc(collection(db, 'dmThreads', threadId, 'messages'), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `dmThreads/${threadId}/messages`);
    }
  }

  async consumeDmViewOnce(otherUid: string, messageId: string): Promise<void> {
    if (!otherUid || !messageId) return;
    const threadId = getDmThreadId(this.uid, otherUid);
    try {
      await updateDoc(doc(db, 'dmThreads', threadId, 'messages', messageId), {
        viewed: true,
        imageUrl: '',
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `dmThreads/${threadId}/messages/${messageId}`
      );
    }
  }

  disconnect(): void {
    this.disconnected = true;
    window.removeEventListener('pagehide', this.handleWindowUnload);
    window.removeEventListener('beforeunload', this.handleWindowUnload);
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.stalePruneTimer !== null) {
      window.clearInterval(this.stalePruneTimer);
      this.stalePruneTimer = null;
    }
    if (this.flushMoveTimer !== null) {
      window.clearTimeout(this.flushMoveTimer);
      this.flushMoveTimer = null;
    }
    this.clearRoomMsgTimers();
    this.unsubPlayers?.();
    this.unsubPlayers = null;
    this.unsubRoomChat?.();
    this.unsubRoomChat = null;
    this.unsubInteractions?.();
    this.unsubInteractions = null;
    this.unsubDmThreads?.();
    this.unsubDmThreads = null;

    if (this.playerDocReady) {
      this.playerDocReady = false;
      void updateDoc(doc(db, 'players', this.uid), {
        online: false,
        isMoving: false,
        lastSeenAt: serverTimestamp(),
      }).catch(() => {});
    }
  }
}
