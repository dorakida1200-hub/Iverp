import type {
  AvatarConfig,
  EmoteId,
  PlayerProfile,
  PrivateMessage,
  RaceLeaderboardEntry,
  RemotePlayerState,
  SceneId,
  SeasonalEventState,
} from '../types';

export interface MultiplayerCallbacks {
  onWelcome: (data: {
    selfId: string;
    onlineCount: number;
    players: RemotePlayerState[];
    event: SeasonalEventState;
    leaderboards: Record<string, RaceLeaderboardEntry[]>;
  }) => void;
  onOnlineCount: (count: number) => void;
  onRoomState: (room: SceneId, players: RemotePlayerState[]) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (id: string) => void;
  onPlayerMoved: (data: {
    id: string;
    x: number;
    z: number;
    rotY: number;
    emote: EmoteId;
    hasDrink: boolean;
    isMoving: boolean;
    isSprinting: boolean;
  }) => void;
  onPlayerUpdated: (player: RemotePlayerState) => void;
  onChatMsg: (senderId: string, senderName: string, text: string) => void;
  onSyncDance: (senderId: string, senderName: string, danceId: EmoteId) => void;
  onPokeReceived: (fromId: string, fromName: string) => void;
  onFriendRequestReceived: (fromId: string, fromName: string) => void;
  onFriendAccepted: (fromId: string, fromName: string) => void;
  onDmReceived: (fromId: string, fromName: string, message: PrivateMessage) => void;
  onDmViewOnceOpened: (fromId: string, messageId: string) => void;
  onEventState: (event: SeasonalEventState, justStarted?: boolean, justEnded?: boolean) => void;
  onLeaderboardUpdate: (leaderboards: Record<string, RaceLeaderboardEntry[]>) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private closedManually = false;
  private lastJoinPayload: Record<string, unknown> | null = null;
  private lastMoveSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  connect(initialJoin: {
    room: SceneId;
    profile: PlayerProfile;
    avatar: AvatarConfig;
    x: number;
    z: number;
    rotY: number;
  }): void {
    this.closedManually = false;
    this.lastJoinPayload = { type: 'join', ...initialJoin, emote: 'none', hasDrink: false };
    this.openSocket();
  }

  private openSocket(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.callbacks.onConnectionChange?.(true);
        if (this.lastJoinPayload) {
          this.send(this.lastJoinPayload);
        }
      };

      ws.onmessage = (evt) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(evt.data));
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'welcome') {
          this.callbacks.onWelcome({
            selfId: String(msg.selfId || ''),
            onlineCount: Number(msg.onlineCount || 1),
            players: (msg.players as RemotePlayerState[]) || [],
            event: msg.event as SeasonalEventState,
            leaderboards: (msg.leaderboards as Record<string, RaceLeaderboardEntry[]>) || {},
          });
        } else if (type === 'online_count') {
          this.callbacks.onOnlineCount(Number(msg.onlineCount || 1));
        } else if (type === 'room_state') {
          this.callbacks.onRoomState(msg.room as SceneId, (msg.players as RemotePlayerState[]) || []);
        } else if (type === 'player_joined') {
          this.callbacks.onPlayerJoined(msg.player as RemotePlayerState);
        } else if (type === 'player_left') {
          this.callbacks.onPlayerLeft(String(msg.id || ''));
        } else if (type === 'player_moved') {
          this.callbacks.onPlayerMoved({
            id: String(msg.id || ''),
            x: Number(msg.x || 0),
            z: Number(msg.z || 0),
            rotY: Number(msg.rotY || 0),
            emote: (msg.emote as EmoteId) || 'none',
            hasDrink: Boolean(msg.hasDrink),
            isMoving: Boolean(msg.isMoving),
            isSprinting: Boolean(msg.isSprinting),
          });
        } else if (type === 'player_updated') {
          this.callbacks.onPlayerUpdated(msg.player as RemotePlayerState);
        } else if (type === 'chat_msg') {
          this.callbacks.onChatMsg(String(msg.senderId || ''), String(msg.senderName || 'Jogador'), String(msg.text || ''));
        } else if (type === 'sync_dance') {
          this.callbacks.onSyncDance(
            String(msg.senderId || ''),
            String(msg.senderName || 'Jogador'),
            (msg.danceId as EmoteId) || 'quadrilha'
          );
        } else if (type === 'poke_received') {
          this.callbacks.onPokeReceived(String(msg.fromId || ''), String(msg.fromName || 'Jogador'));
        } else if (type === 'friend_request_received') {
          this.callbacks.onFriendRequestReceived(String(msg.fromId || ''), String(msg.fromName || 'Jogador'));
        } else if (type === 'friend_accepted') {
          this.callbacks.onFriendAccepted(String(msg.fromId || ''), String(msg.fromName || 'Jogador'));
        } else if (type === 'dm_received') {
          this.callbacks.onDmReceived(
            String(msg.fromId || ''),
            String(msg.fromName || 'Jogador'),
            msg.message as PrivateMessage
          );
        } else if (type === 'dm_view_once_opened') {
          this.callbacks.onDmViewOnceOpened(String(msg.fromId || ''), String(msg.messageId || ''));
        } else if (type === 'event_state') {
          this.callbacks.onEventState(
            msg.event as SeasonalEventState,
            Boolean(msg.justStarted),
            Boolean(msg.justEnded)
          );
        } else if (type === 'leaderboard_update') {
          this.callbacks.onLeaderboardUpdate((msg.leaderboards as Record<string, RaceLeaderboardEntry[]>) || {});
        }
      };

      ws.onclose = () => {
        this.callbacks.onConnectionChange?.(false);
        this.ws = null;
        if (!this.closedManually && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.openSocket();
          }, 2500);
        }
      };
    } catch {
      // Ignore connection setup error
    }
  }

  disconnect(): void {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // Ignore send failure
      }
    }
  }

  sendMove(state: {
    x: number;
    z: number;
    rotY: number;
    emote: EmoteId;
    hasDrink: boolean;
    isMoving: boolean;
    isSprinting: boolean;
    force?: boolean;
  }): void {
    const now = performance.now();
    if (!state.force && now - this.lastMoveSentAt < 85) return;
    this.lastMoveSentAt = now;
    if (this.lastJoinPayload) {
      this.lastJoinPayload.x = state.x;
      this.lastJoinPayload.z = state.z;
      this.lastJoinPayload.rotY = state.rotY;
    }
    this.send({
      type: 'move',
      x: Math.round(state.x * 100) / 100,
      z: Math.round(state.z * 100) / 100,
      rotY: Math.round(state.rotY * 100) / 100,
      emote: state.emote,
      hasDrink: state.hasDrink,
      isMoving: state.isMoving,
      isSprinting: state.isSprinting,
    });
  }

  sendRoomChange(room: SceneId, x: number, z: number): void {
    if (this.lastJoinPayload) {
      this.lastJoinPayload.room = room;
      this.lastJoinPayload.x = x;
      this.lastJoinPayload.z = z;
    }
    this.send({ type: 'room_change', room, x, z });
  }

  sendAvatarUpdate(profile: PlayerProfile, avatar: AvatarConfig): void {
    if (this.lastJoinPayload) {
      this.lastJoinPayload.profile = profile;
      this.lastJoinPayload.avatar = avatar;
    }
    this.send({ type: 'avatar_update', profile, avatar });
  }

  sendChat(text: string): void {
    this.send({ type: 'chat', text });
  }

  sendSyncDance(danceId: EmoteId): void {
    this.send({ type: 'sync_dance', danceId });
  }

  sendPoke(targetId: string): void {
    this.send({ type: 'poke', targetId });
  }

  sendFriendRequest(targetId: string): void {
    this.send({ type: 'friend_request', targetId });
  }

  sendFriendAccept(targetId: string): void {
    this.send({ type: 'friend_accept', targetId });
  }

  sendDm(targetId: string, message: PrivateMessage): void {
    this.send({ type: 'dm_send', targetId, message });
  }

  sendDmViewOnceOpened(targetId: string, messageId: string): void {
    this.send({ type: 'dm_view_once_opened', targetId, messageId });
  }

  sendRaceSubmit(routeId: string, timeSec: number, mountLabel: string): void {
    this.send({ type: 'race_submit', routeId, timeSec, mountLabel });
  }

  sendTriggerEvent(eventId?: 'cidade_junina' | 'pingo_mei_dia'): void {
    this.send({ type: 'trigger_event', eventId });
  }
}
