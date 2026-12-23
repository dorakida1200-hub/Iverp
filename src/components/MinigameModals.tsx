import React, { useEffect, useRef, useState } from 'react';
import { DELIVERY_JOBS, RACE_ROUTES } from '../data/gameData';
import type { DeliveryJobDef, RaceLeaderboardEntry, RaceRouteDef, RaceRouteId } from '../types';
import { soundscape } from '../audio/soundscape';

/* -------------------------------------------------------------------------- */
/* 1. BARRACA DA PESCARIA (ESTAÇÃO DAS ARTES PARQUE)                          */
/* -------------------------------------------------------------------------- */
interface FishItem {
  id: number;
  emoji: string;
  label: string;
  coins: number;
  x: number; // 0..100%
  y: number; // 18..82%
  speed: number;
  dir: 1 | -1;
}

const FISH_POOL = [
  { emoji: '🐟', label: 'Peixinho Azul', coins: 15, speed: 24 },
  { emoji: '🐠', label: 'Peixe Dourado', coins: 30, speed: 34 },
  { emoji: '🐡', label: 'Baiacu Fofo', coins: 25, speed: 28 },
  { emoji: '🐙', label: 'Polvo Raro', coins: 50, speed: 42 },
  { emoji: '🥾', label: 'Botinha Velha', coins: 0, speed: 18 },
];

export const PescariaModal: React.FC<{
  onClose: () => void;
  onReward: (coins: number, summary: string) => void;
}> = ({ onClose, onReward }) => {
  const [fishes, setFishes] = useState<FishItem[]>(() =>
    Array.from({ length: 6 }, (_, i) => {
      const f = FISH_POOL[i % FISH_POOL.length];
      return {
        id: i + 1,
        emoji: f.emoji,
        label: f.label,
        coins: f.coins,
        x: 12 + i * 15,
        y: 22 + (i % 4) * 18,
        speed: f.speed,
        dir: i % 2 === 0 ? 1 : -1,
      };
    })
  );
  const [hookX, setHookX] = useState(50);
  const [casting, setCasting] = useState(false);
  const [castsLeft, setCastsLeft] = useState(5);
  const [earned, setEarned] = useState(0);
  const [feedback, setFeedback] = useState('Mire nos peixinhos e clique em Pescar!');
  const fishesRef = useRef(fishes);
  fishesRef.current = fishes;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setFishes((prev) =>
        prev.map((fish) => {
          let nx = fish.x + fish.dir * fish.speed * dt;
          let nd = fish.dir;
          if (nx > 92) {
            nx = 92;
            nd = -1;
          } else if (nx < 8) {
            nx = 8;
            nd = 1;
          }
          return { ...fish, x: nx, dir: nd };
        })
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleCast = () => {
    if (casting || castsLeft <= 0) return;
    setCasting(true);
    setCastsLeft((c) => c - 1);

    const hit = fishesRef.current.find((f) => Math.abs(f.x - hookX) < 10.5);
    window.setTimeout(() => {
      if (hit) {
        if (hit.coins > 0) {
          soundscape.playCoinSfx();
          setEarned((e) => e + hit.coins);
          setFeedback(`🎣 Fisgou ${hit.emoji} ${hit.label}! +${hit.coins} Moscools!`);
        } else {
          setFeedback(`😂 Ops! Fisgou uma ${hit.emoji} ${hit.label} (0 moedas)!`);
        }
        setFishes((prev) =>
          prev.map((f) => {
            if (f.id !== hit.id) return f;
            const next = FISH_POOL[Math.floor(Math.random() * FISH_POOL.length)];
            return { ...f, ...next, x: Math.random() > 0.5 ? 10 : 90 };
          })
        );
      } else {
        setFeedback('💦 Quase! O peixinho escapou, tente de novo!');
      }
      setCasting(false);
    }, 320);
  };

  const finished = castsLeft === 0 && !casting;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-cyan-500/40 rounded-3xl w-full max-w-lg p-5 shadow-2xl">
        <div className="flex justify-between items-center mb-3">
          <div>
            <h2 className="text-xl font-black text-white">🎣 Barraca da Pescaria</h2>
            <p className="text-xs text-cyan-300">Parque da Estação das Artes • Ganhe Moscools 🪙</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="flex justify-between items-center mb-3 bg-slate-800/80 rounded-xl px-3.5 py-2 text-xs font-bold">
          <span className="text-amber-300">🪙 Ganhos: +{earned} Moscools</span>
          <span className="text-slate-300">🎣 Tentativas: {castsLeft}/5</span>
        </div>

        {/* Interactive Pond */}
        <div
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = ((e.clientX - rect.left) / rect.width) * 100;
            setHookX(Math.max(8, Math.min(92, pct)));
          }}
          onClick={handleCast}
          className="relative h-56 rounded-2xl overflow-hidden border-2 border-cyan-400/50 bg-gradient-to-b from-sky-500/40 via-cyan-600/60 to-blue-900 cursor-crosshair select-none"
        >
          {/* Fishing line & hook */}
          <div
            style={{ left: `${hookX}%` }}
            className={`absolute top-0 w-0.5 bg-white/90 transition-all duration-200 ${
              casting ? 'h-[78%]' : 'h-10'
            }`}
          >
            <div className="absolute -bottom-3 -left-2.5 text-lg">🪝</div>
          </div>

          {fishes.map((fish) => (
            <div
              key={fish.id}
              style={{
                left: `${fish.x}%`,
                top: `${fish.y}%`,
                transform: `translate(-50%, -50%) scaleX(${fish.dir === 1 ? -1 : 1})`,
              }}
              className="absolute text-3xl drop-shadow-md pointer-events-none"
            >
              {fish.emoji}
            </div>
          ))}
        </div>

        <div className="mt-3 text-center text-xs font-semibold text-amber-200 min-h-[20px]">
          {feedback}
        </div>

        <div className="mt-3 flex gap-2">
          {!finished ? (
            <button
              onClick={handleCast}
              disabled={casting}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-black shadow-lg"
            >
              🎣 JOGAR ANZOL!
            </button>
          ) : (
            <button
              onClick={() => {
                onReward(earned, `Pescaria concluída! Você ganhou +${earned} Moscools 🪙`);
                onClose();
              }}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black shadow-lg"
            >
              🪙 Resgatar +{earned} Moscools
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. BARRACA DAS ARGOLAS (ESTAÇÃO DAS ARTES PARQUE)                          */
/* -------------------------------------------------------------------------- */
export const ArgolasModal: React.FC<{
  onClose: () => void;
  onReward: (coins: number, summary: string) => void;
}> = ({ onClose, onReward }) => {
  const [cursor, setCursor] = useState(50);
  const [ringsLeft, setRingsLeft] = useState(5);
  const [earned, setEarned] = useState(0);
  const [feedback, setFeedback] = useState('Aperte JOGAR ARGOLA quando alinhar com um pino dourado!');
  const [lastPin, setLastPin] = useState<number | null>(null);
  const cursorRef = useRef(50);

  const pins = [
    { x: 18, label: '🧸', coins: 20 },
    { x: 38, label: '⭐', coins: 35 },
    { x: 52, label: '👑', coins: 55 },
    { x: 70, label: '🎁', coins: 30 },
    { x: 85, label: '🎈', coins: 15 },
  ];

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const val = 50 + Math.sin(t * 3.1) * 44;
      cursorRef.current = val;
      setCursor(val);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleToss = () => {
    if (ringsLeft <= 0) return;
    setRingsLeft((r) => r - 1);
    const pos = cursorRef.current;
    const hitIdx = pins.findIndex((p) => Math.abs(p.x - pos) < 6.8);
    if (hitIdx >= 0) {
      const p = pins[hitIdx];
      soundscape.playCoinSfx();
      setLastPin(hitIdx);
      setEarned((e) => e + p.coins);
      setFeedback(`🎯 Na mosca! Acertou ${p.label} e ganhou +${p.coins} Moscools!`);
    } else {
      setLastPin(null);
      setFeedback('💨 A argola bateu na borda! Tente alinhar bem no pino!');
    }
  };

  const finished = ringsLeft === 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-pink-500/40 rounded-3xl w-full max-w-lg p-5 shadow-2xl">
        <div className="flex justify-between items-center mb-3">
          <div>
            <h2 className="text-xl font-black text-white">⭕ Jogo das Argolas</h2>
            <p className="text-xs text-pink-300">Acerte o pino 👑 central para ganhar até 55 🪙!</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="flex justify-between items-center mb-4 bg-slate-800/80 rounded-xl px-3.5 py-2 text-xs font-bold">
          <span className="text-amber-300">🪙 Ganhos: +{earned} Moscools</span>
          <span className="text-slate-300">⭕ Argolas: {ringsLeft}/5</span>
        </div>

        {/* Carnival Peg Board */}
        <div className="relative h-44 rounded-2xl bg-gradient-to-b from-fuchsia-950/90 to-slate-900 border-2 border-pink-400/40 overflow-hidden">
          {pins.map((pin, idx) => (
            <div
              key={idx}
              style={{ left: `${pin.x}%` }}
              className="absolute bottom-6 -translate-x-1/2 flex flex-col items-center"
            >
              <span className={`text-2xl ${lastPin === idx ? 'scale-125' : ''} transition-transform`}>
                {pin.label}
              </span>
              <div className="w-2.5 h-10 rounded-t-full bg-gradient-to-b from-amber-300 to-amber-600 mt-1" />
              <span className="text-[10px] font-black text-amber-300 mt-1">+{pin.coins}</span>
            </div>
          ))}

          {/* Moving Glowing Ring */}
          <div
            style={{ left: `${cursor}%` }}
            className="absolute top-6 -translate-x-1/2 flex flex-col items-center pointer-events-none"
          >
            <div className="w-11 h-5 rounded-full border-4 border-cyan-300 shadow-lg" />
            <div className="w-0.5 h-24 bg-cyan-300/40" />
          </div>
        </div>

        <div className="mt-3 text-center text-xs font-semibold text-pink-200 min-h-[20px]">
          {feedback}
        </div>

        <div className="mt-3 flex gap-2">
          {!finished ? (
            <button
              onClick={handleToss}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:brightness-110 text-white font-black shadow-lg"
            >
              ⭕ JOGAR ARGOLA!
            </button>
          ) : (
            <button
              onClick={() => {
                onReward(earned, `Jogo das Argolas finalizado! +${earned} Moscools 🪙`);
                onClose();
              }}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black shadow-lg"
            >
              🪙 Resgatar +{earned} Moscools
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. CENTRAL DE CORRIDAS DE ANIMAIS & ENTREGAS NAS RODOVIAS DO RN            */
/* -------------------------------------------------------------------------- */
export const RaceAndDeliveryModal: React.FC<{
  leaderboards: Record<string, RaceLeaderboardEntry[]>;
  onStartRace: (route: RaceRouteDef) => void;
  onStartDelivery: (job: DeliveryJobDef) => void;
  onClose: () => void;
}> = ({ leaderboards, onStartRace, onStartDelivery, onClose }) => {
  const [tab, setTab] = useState<'corridas' | 'entregas'>('corridas');
  const [selectedRoute, setSelectedRoute] = useState<RaceRouteId>('tibau');

  const activeBoard = leaderboards[selectedRoute] || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-amber-500/40 rounded-3xl w-full max-w-2xl p-5 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl font-black text-white">🏁 Corridas & Entregas nas Rodovias do RN</h2>
            <p className="text-xs text-slate-400">
              Dispute corridas de jumento/animais ou faça entregas rápidas para ganhar Moscools 🪙!
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            onClick={() => setTab('corridas')}
            className={`py-2.5 rounded-xl font-bold text-xs border transition-all ${
              tab === 'corridas'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            🏁 Corridas de Animais
          </button>
          <button
            onClick={() => setTab('entregas')}
            className={`py-2.5 rounded-xl font-bold text-xs border transition-all ${
              tab === 'entregas'
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            📦 Entregas (Melão & Sal)
          </button>
        </div>

        {tab === 'corridas' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {RACE_ROUTES.map((r) => (
                <div
                  key={r.id}
                  onClick={() => setSelectedRoute(r.id)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    selectedRoute === r.id
                      ? 'bg-amber-500/15 border-amber-400'
                      : 'bg-slate-800/70 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="text-2xl mb-1">{r.emoji}</div>
                  <div className="font-black text-white text-sm">{r.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{r.desc}</div>
                  <div className="text-xs font-extrabold text-amber-300 mt-2">
                    🪙 +{r.rewardCoins} Moscools
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartRace(r);
                      onClose();
                    }}
                    className="w-full mt-2.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    🏁 CORRER AGORA
                  </button>
                </div>
              ))}
            </div>

            {/* Live Server Leaderboard */}
            <div className="bg-slate-800/70 border border-slate-700 rounded-2xl p-3.5">
              <div className="text-xs font-black text-amber-300 uppercase tracking-wider mb-2">
                🏆 Placar Oficial — {RACE_ROUTES.find((r) => r.id === selectedRoute)?.name}
              </div>
              {activeBoard.length === 0 ? (
                <div className="text-xs text-slate-400">Seja o primeiro a registrar um recorde!</div>
              ) : (
                <div className="space-y-1.5">
                  {activeBoard.slice(0, 6).map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between bg-slate-900/70 px-3 py-1.5 rounded-xl text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-black text-amber-400 w-5">#{idx + 1}</span>
                        <span className="font-bold text-white">{entry.playerName}</span>
                        <span className="text-[11px] text-slate-400">{entry.mountLabel}</span>
                      </div>
                      <span className="font-black text-emerald-300">{entry.timeSec.toFixed(2)}s</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DELIVERY_JOBS.map((job) => (
              <div
                key={job.id}
                className="p-4 rounded-2xl bg-slate-800/80 border border-emerald-500/30 flex flex-col justify-between"
              >
                <div>
                  <div className="text-3xl mb-2">{job.emoji}</div>
                  <div className="font-black text-white text-base">{job.title}</div>
                  <p className="text-xs text-slate-300 mt-1">
                    Pegue <strong>{job.cargoLabel}</strong> e entregue em <strong>{job.dropoffLabel}</strong>!
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-bold">
                    <span className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300">
                      🪙 +{job.rewardCoins} base
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">
                      ⚡ +{job.timeBonusCoins} bônus rápido ({job.timeLimitSec}s)
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    onStartDelivery(job);
                    onClose();
                  }}
                  className="w-full mt-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs"
                >
                  📦 ACEITAR ENTREGA
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. TIRO AO ALVO / DERRUBA-LATAS DO PARQUE (ESTAÇÃO DAS ARTES)              */
/* -------------------------------------------------------------------------- */
interface TargetSlot {
  id: number;
  kind: 'empty' | 'can' | 'star' | 'crown' | 'bomb';
  emoji: string;
  points: number;
}

const TARGET_POOL: Array<{ kind: TargetSlot['kind']; emoji: string; points: number }> = [
  { kind: 'can', emoji: '🎯', points: 15 },
  { kind: 'can', emoji: '🥫', points: 15 },
  { kind: 'star', emoji: '⭐', points: 30 },
  { kind: 'crown', emoji: '👑', points: 50 },
  { kind: 'bomb', emoji: '💣', points: -15 },
];

export const TiroAoAlvoModal: React.FC<{
  onClose: () => void;
  onReward: (coins: number, summary: string) => void;
}> = ({ onClose, onReward }) => {
  const [slots, setSlots] = useState<TargetSlot[]>(() =>
    Array.from({ length: 9 }, (_, i) => ({ id: i, kind: 'empty', emoji: '', points: 0 }))
  );
  const [timeLeft, setTimeLeft] = useState(15);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feedback, setFeedback] = useState('Acerte 🎯 ⭐ 👑 rápido e desvie das 💣!');

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timeLeft]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const spawner = window.setInterval(() => {
      setSlots((prev) =>
        prev.map((slot) => {
          if (Math.random() < 0.36) {
            const pick = TARGET_POOL[Math.floor(Math.random() * TARGET_POOL.length)];
            return { id: slot.id, ...pick };
          }
          if (Math.random() < 0.45) {
            return { id: slot.id, kind: 'empty', emoji: '', points: 0 };
          }
          return slot;
        })
      );
    }, 620);
    return () => window.clearInterval(spawner);
  }, [timeLeft]);

  const handleHit = (slot: TargetSlot) => {
    if (timeLeft <= 0 || slot.kind === 'empty') return;
    setSlots((prev) =>
      prev.map((s) => (s.id === slot.id ? { id: s.id, kind: 'empty', emoji: '', points: 0 } : s))
    );

    if (slot.kind === 'bomb') {
      setCombo(0);
      setScore((sc) => Math.max(0, sc + slot.points));
      setFeedback('💥 Ops! Acertou a bomba! -15 pts e combo zerado.');
    } else {
      const nextCombo = combo + 1;
      const mult = nextCombo >= 5 ? 3 : nextCombo >= 3 ? 2 : 1;
      const gain = slot.points * mult;
      setCombo(nextCombo);
      setScore((sc) => sc + gain);
      soundscape.playCoinSfx();
      setFeedback(
        mult > 1
          ? `🔥 COMBO x${mult}! Acertou ${slot.emoji} (+${gain} pts)!`
          : `🎯 Boa mira! Acertou ${slot.emoji} (+${gain} pts)!`
      );
    }
  };

  const earnedCoins = Math.min(180, Math.max(10, Math.round(score * 0.45)));
  const finished = timeLeft <= 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-orange-500/40 rounded-3xl w-full max-w-md p-5 shadow-2xl">
        <div className="flex justify-between items-center mb-3">
          <div>
            <h2 className="text-xl font-black text-white">🎯 Tiro ao Alvo do Parque</h2>
            <p className="text-xs text-orange-300">Estação das Artes • Derrube alvos em 15s!</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="flex justify-between items-center mb-3 bg-slate-800/80 rounded-xl px-3.5 py-2 text-xs font-bold">
          <span className="text-amber-300">⭐ Pontos: {score}</span>
          <span className="text-orange-300">🔥 Combo: x{combo >= 5 ? 3 : combo >= 3 ? 2 : 1}</span>
          <span className={timeLeft <= 4 ? 'text-rose-400 animate-pulse' : 'text-cyan-300'}>
            ⏱️ {timeLeft}s
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-gradient-to-b from-slate-950 to-orange-950/40 border border-orange-500/30">
          {slots.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => handleHit(slot)}
              className={`h-20 rounded-2xl border-2 flex flex-col items-center justify-center transition-all select-none ${
                slot.kind === 'empty'
                  ? 'bg-slate-900/70 border-slate-800 text-slate-700'
                  : slot.kind === 'bomb'
                  ? 'bg-rose-950/80 border-rose-500/70 hover:scale-105 active:scale-95'
                  : slot.kind === 'crown'
                  ? 'bg-amber-500/25 border-amber-300 hover:scale-105 active:scale-95 shadow-lg'
                  : 'bg-orange-500/20 border-orange-400/70 hover:scale-105 active:scale-95'
              }`}
            >
              {slot.kind !== 'empty' ? (
                <>
                  <span className="text-3xl leading-none">{slot.emoji}</span>
                  <span className="text-[10px] font-black text-white mt-1">
                    {slot.points > 0 ? `+${slot.points}` : slot.points}
                  </span>
                </>
              ) : (
                <span className="text-lg opacity-25">•</span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-3 text-center text-xs font-semibold text-orange-200 min-h-[20px]">
          {feedback}
        </div>

        <div className="mt-3">
          {!finished ? (
            <div className="text-center text-[11px] text-slate-400">
              Clique nos alvos assim que aparecerem! Prêmio estimado: 🪙 +{earnedCoins} Moscools
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onReward(
                  earnedCoins,
                  `Tiro ao Alvo concluído (${score} pts)! +${earnedCoins} Moscools 🪙`
                );
                onClose();
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black shadow-lg"
            >
              🪙 Resgatar +{earnedCoins} Moscools
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

