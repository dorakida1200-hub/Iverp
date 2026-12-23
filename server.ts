import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerPlayer {
  id: string;
  room: string;
  profile: Record<string, unknown>;
  avatar: Record<string, unknown>;
  x: number;
  z: number;
  rotY: number;
  emote: string;
  hasDrink: boolean;
  isMoving: boolean;
  isSprinting: boolean;
  ws: WebSocket;
}

interface LeaderboardRecord {
  id: string;
  routeId: string;
  playerName: string;
  mountLabel: string;
  timeSec: number;
  date: string;
}

interface SeasonalEventState {
  active: boolean;
  eventId: 'cidade_junina' | 'pingo_mei_dia';
  title: string;
  subtitle: string;
  emoji: string;
  secondsLeft: number;
  nextEventIn: number;
  nextTitle: string;
}

const PORT = 3000;
const EVENT_INTERVAL_SEC = 150;
const EVENT_DURATION_SEC = 45;

const EVENTS_CATALOG: Array<{
  eventId: 'cidade_junina' | 'pingo_mei_dia';
  title: string;
  subtitle: string;
  emoji: string;
}> = [
  {
    eventId: 'cidade_junina',
    title: 'Mossoró Cidade Junina',
    subtitle: 'Fogos no céu & Desfile de Quadrilha na Estação das Artes!',
    emoji: '🎆',
  },
  {
    eventId: 'pingo_mei_dia',
    title: 'Pingo da Mei Dia',
    subtitle: 'Chuva de confetes, forró e trio na Av. Rio Branco!',
    emoji: '🎊',
  },
];

const players = new Map<string, ServerPlayer>();
const leaderboards: Record<string, LeaderboardRecord[]> = {
  tibau: [
    { id: 'seed_1', routeId: 'tibau', playerName: 'Raíssa do Sertão', mountLabel: '🐎 Cavalo', timeSec: 18.4, date: 'Hoje' },
    { id: 'seed_2', routeId: 'tibau', playerName: 'Matheus Cangaceiro', mountLabel: '🫏 Jumento', timeSec: 21.8, date: 'Hoje' },
  ],
  passagem_de_pedra: [
    { id: 'seed_3', routeId: 'passagem_de_pedra', playerName: 'Chico Tropeiro', mountLabel: '🫏 Jumento', timeSec: 20.5, date: 'Hoje' },
    { id: 'seed_4', routeId: 'passagem_de_pedra', playerName: 'Bia Caramelo', mountLabel: '🐕 Caramelo', timeSec: 23.1, date: 'Hoje' },
  ],
  assu: [
    { id: 'seed_5', routeId: 'assu', playerName: 'Vitor Drag', mountLabel: '🐈 Gato', timeSec: 19.6, date: 'Hoje' },
    { id: 'seed_6', routeId: 'assu', playerName: 'Kauã Pinguim', mountLabel: '🐐 Bode', timeSec: 24.0, date: 'Hoje' },
  ],
};

let eventIndex = 0;
let eventActive = false;
let eventRemainingSec = 0;
let nextEventCountdown = 55; // First event fires soon so players experience it quickly!

function getEventState(): SeasonalEventState {
  const current = EVENTS_CATALOG[eventIndex % EVENTS_CATALOG.length];
  const next = EVENTS_CATALOG[(eventIndex + 1) % EVENTS_CATALOG.length];
  return {
    active: eventActive,
    eventId: current.eventId,
    title: current.title,
    subtitle: current.subtitle,
    emoji: current.emoji,
    secondsLeft: eventActive ? eventRemainingSec : 0,
    nextEventIn: eventActive ? 0 : nextEventCountdown,
    nextTitle: eventActive ? next.title : current.title,
  };
}

function serializePlayer(p: ServerPlayer) {
  return {
    id: p.id,
    room: p.room,
    profile: p.profile,
    avatar: p.avatar,
    x: p.x,
    z: p.z,
    rotY: p.rotY,
    emote: p.emote,
    hasDrink: p.hasDrink,
    isMoving: p.isMoving,
    isSprinting: p.isSprinting,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore broken socket
    }
  }
}

function broadcastRoom(room: string, payload: unknown, excludeId?: string): void {
  const data = JSON.stringify(payload);
  players.forEach((p) => {
    if (p.room === room && p.id !== excludeId && p.ws.readyState === WebSocket.OPEN) {
      try {
        p.ws.send(data);
      } catch {
        // Ignore broken socket
      }
    }
  });
}

function broadcastAll(payload: unknown): void {
  const data = JSON.stringify(payload);
  players.forEach((p) => {
    if (p.ws.readyState === WebSocket.OPEN) {
      try {
        p.ws.send(data);
      } catch {
        // Ignore broken socket
      }
    }
  });
}

function triggerEventNow(forcedEventId?: 'cidade_junina' | 'pingo_mei_dia'): void {
  if (forcedEventId) {
    const idx = EVENTS_CATALOG.findIndex((e) => e.eventId === forcedEventId);
    if (idx >= 0) eventIndex = idx;
  }
  eventActive = true;
  eventRemainingSec = EVENT_DURATION_SEC;
  nextEventCountdown = EVENT_INTERVAL_SEC;
  broadcastAll({ type: 'event_state', event: getEventState(), justStarted: true });
}

// Server-authoritative seasonal event ticker
setInterval(() => {
  if (eventActive) {
    eventRemainingSec -= 1;
    if (eventRemainingSec <= 0) {
      eventActive = false;
      eventIndex = (eventIndex + 1) % EVENTS_CATALOG.length;
      nextEventCountdown = EVENT_INTERVAL_SEC;
      broadcastAll({ type: 'event_state', event: getEventState(), justEnded: true });
    } else if (eventRemainingSec % 5 === 0 || eventRemainingSec <= 5) {
      broadcastAll({ type: 'event_state', event: getEventState() });
    }
  } else {
    nextEventCountdown -= 1;
    if (nextEventCountdown <= 0) {
      triggerEventNow();
    } else if (nextEventCountdown % 10 === 0 || nextEventCountdown <= 5) {
      broadcastAll({ type: 'event_state', event: getEventState() });
    }
  }
}, 1000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, online: players.size, event: getEventState() });
  });

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ leaderboards });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 5 * 1024 * 1024 });

  wss.on('connection', (ws) => {
    const clientId = `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    let player: ServerPlayer | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'join') {
        const room = String(msg.room || 'street');
        player = {
          id: clientId,
          room,
          profile: (msg.profile as Record<string, unknown>) || { name: 'Jogador', flag: 'nordeste' },
          avatar: (msg.avatar as Record<string, unknown>) || {},
          x: Number(msg.x) || 0,
          z: Number(msg.z) || 8,
          rotY: Number(msg.rotY) || 0,
          emote: String(msg.emote || 'none'),
          hasDrink: Boolean(msg.hasDrink),
          isMoving: false,
          isSprinting: false,
          ws,
        };
        players.set(clientId, player);

        const roomPlayers: ReturnType<typeof serializePlayer>[] = [];
        players.forEach((p) => {
          if (p.room === room && p.id !== clientId) {
            roomPlayers.push(serializePlayer(p));
          }
        });

        sendJson(ws, {
          type: 'welcome',
          selfId: clientId,
          onlineCount: players.size,
          players: roomPlayers,
          event: getEventState(),
          leaderboards,
        });

        broadcastRoom(room, { type: 'player_joined', player: serializePlayer(player) }, clientId);
        broadcastAll({ type: 'online_count', onlineCount: players.size });
        return;
      }

      if (!player) return;

      if (type === 'move') {
        player.x = Number(msg.x) || 0;
        player.z = Number(msg.z) || 0;
        player.rotY = Number(msg.rotY) || 0;
        player.emote = String(msg.emote || 'none');
        player.hasDrink = Boolean(msg.hasDrink);
        player.isMoving = Boolean(msg.isMoving);
        player.isSprinting = Boolean(msg.isSprinting);

        broadcastRoom(
          player.room,
          {
            type: 'player_moved',
            id: player.id,
            x: player.x,
            z: player.z,
            rotY: player.rotY,
            emote: player.emote,
            hasDrink: player.hasDrink,
            isMoving: player.isMoving,
            isSprinting: player.isSprinting,
          },
          player.id
        );
      } else if (type === 'avatar_update') {
        if (msg.profile && typeof msg.profile === 'object') {
          player.profile = msg.profile as Record<string, unknown>;
        }
        if (msg.avatar && typeof msg.avatar === 'object') {
          player.avatar = msg.avatar as Record<string, unknown>;
        }
        broadcastRoom(player.room, { type: 'player_updated', player: serializePlayer(player) }, player.id);
      } else if (type === 'room_change') {
        const nextRoom = String(msg.room || 'street');
        const prevRoom = player.room;
        if (nextRoom !== prevRoom) {
          broadcastRoom(prevRoom, { type: 'player_left', id: player.id }, player.id);
          player.room = nextRoom;
          player.x = Number(msg.x) || 0;
          player.z = Number(msg.z) || 8;
          player.emote = 'none';

          const roomPlayers: ReturnType<typeof serializePlayer>[] = [];
          players.forEach((p) => {
            if (p.room === nextRoom && p.id !== player!.id) {
              roomPlayers.push(serializePlayer(p));
            }
          });

          sendJson(ws, {
            type: 'room_state',
            room: nextRoom,
            players: roomPlayers,
          });
          broadcastRoom(nextRoom, { type: 'player_joined', player: serializePlayer(player) }, player.id);
        }
      } else if (type === 'chat') {
        const text = String(msg.text || '').trim().slice(0, 140);
        if (!text) return;
        broadcastRoom(
          player.room,
          {
            type: 'chat_msg',
            senderId: player.id,
            senderName: String(player.profile.name || 'Jogador'),
            text,
          },
          player.id
        );
      } else if (type === 'sync_dance') {
        const danceId = String(msg.danceId || 'quadrilha');
        player.emote = danceId;
        broadcastRoom(
          player.room,
          {
            type: 'sync_dance',
            senderId: player.id,
            senderName: String(player.profile.name || 'Jogador'),
            danceId,
          },
          player.id
        );
      } else if (type === 'poke') {
        const targetId = String(msg.targetId || '');
        const target = players.get(targetId);
        if (target) {
          sendJson(target.ws, {
            type: 'poke_received',
            fromId: player.id,
            fromName: String(player.profile.name || 'Jogador'),
          });
        }
      } else if (type === 'friend_request') {
        const targetId = String(msg.targetId || '');
        const target = players.get(targetId);
        if (target) {
          sendJson(target.ws, {
            type: 'friend_request_received',
            fromId: player.id,
            fromName: String(player.profile.name || 'Jogador'),
          });
        }
      } else if (type === 'friend_accept') {
        const targetId = String(msg.targetId || '');
        const target = players.get(targetId);
        if (target) {
          sendJson(target.ws, {
            type: 'friend_accepted',
            fromId: player.id,
            fromName: String(player.profile.name || 'Jogador'),
          });
        }
      } else if (type === 'dm_send') {
        const targetId = String(msg.targetId || '');
        const target = players.get(targetId);
        if (target && msg.message && typeof msg.message === 'object') {
          sendJson(target.ws, {
            type: 'dm_received',
            fromId: player.id,
            fromName: String(player.profile.name || 'Jogador'),
            message: msg.message,
          });
        }
      } else if (type === 'dm_view_once_opened') {
        const targetId = String(msg.targetId || '');
        const target = players.get(targetId);
        if (target) {
          sendJson(target.ws, {
            type: 'dm_view_once_opened',
            fromId: player.id,
            messageId: String(msg.messageId || ''),
          });
        }
      } else if (type === 'race_submit') {
        const routeId = String(msg.routeId || 'tibau');
        const timeSec = Number(msg.timeSec);
        const mountLabel = String(msg.mountLabel || '🫏 Jumento').slice(0, 28);
        if (!Number.isFinite(timeSec) || timeSec <= 1 || timeSec > 600) return;
        const list = leaderboards[routeId] || (leaderboards[routeId] = []);
        list.push({
          id: `rc_${Date.now().toString(36)}`,
          routeId,
          playerName: String(player.profile.name || 'Jogador').slice(0, 22),
          mountLabel,
          timeSec: Math.round(timeSec * 100) / 100,
          date: 'Agora',
        });
        list.sort((a, b) => a.timeSec - b.timeSec);
        if (list.length > 10) list.length = 10;
        broadcastAll({ type: 'leaderboard_update', leaderboards });
      } else if (type === 'trigger_event') {
        const forced = msg.eventId === 'pingo_mei_dia' ? 'pingo_mei_dia' : msg.eventId === 'cidade_junina' ? 'cidade_junina' : undefined;
        triggerEventNow(forced);
      }
    });

    ws.on('close', () => {
      if (player) {
        const leftRoom = player.room;
        const leftId = player.id;
        players.delete(leftId);
        broadcastRoom(leftRoom, { type: 'player_left', id: leftId });
        broadcastAll({ type: 'online_count', onlineCount: players.size });
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Moscool Multiplayer Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
