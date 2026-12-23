import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Mic,
  Pause,
  Play,
  Send,
  Square,
  X,
} from 'lucide-react';
import { COSTUMES, FLAGS } from '../data/gameData';
import type { FriendStatus, NpcTemplate, PrivateMessage } from '../types';

interface PrivateChatModalProps {
  npc: NpcTemplate;
  friendStatus: FriendStatus;
  messages: PrivateMessage[];
  onClose: () => void;
  onSendText: (text: string) => void;
  onSendVoice: (audioUrl: string | undefined, durationSec: number, isSynth: boolean) => void;
  onSendPhoto: (imageUrl: string, viewOnce: boolean) => void;
  onConsumeViewOnce: (msgId: string) => void;
  onPoke: () => void;
  onRequestFriend: () => void;
  onCaptureWorldPhoto: () => string | null;
}

// Play a pleasant short synthesized melodic chime for NPC voice messages or fallback voice notes
function playSynthVoiceNote(durationSec = 2.2): () => void {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};
  const ctx = new AudioCtx();
  const notes = [440, 523.25, 587.33, 659.25, 587.33, 523.25, 698.46, 587.33];
  const step = Math.max(0.18, durationSec / notes.length);
  const now = ctx.currentTime;

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * step);
    gain.gain.setValueAtTime(0.001, now + idx * step);
    gain.gain.exponentialRampToValueAtTime(0.12, now + idx * step + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (idx + 0.9) * step);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * step);
    osc.stop(now + (idx + 0.95) * step);
  });

  return () => {
    ctx.close().catch(() => {});
  };
}

export const PrivateChatModal: React.FC<PrivateChatModalProps> = ({
  npc,
  friendStatus,
  messages,
  onClose,
  onSendText,
  onSendVoice,
  onSendPhoto,
  onConsumeViewOnce,
  onPoke,
  onRequestFriend,
  onCaptureWorldPhoto,
}) => {
  const [text, setText] = useState('');
  const [viewOnceEnabled, setViewOnceEnabled] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activePhotoModal, setActivePhotoModal] = useState<PrivateMessage | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const stopSynthRef = useRef<(() => void) | null>(null);
  const usedFallbackMicRef = useRef(false);

  const flag = FLAGS.find((f) => f.id === npc.flag);
  const costume = COSTUMES.find((c) => c.id === npc.avatar.costume);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (stopSynthRef.current) {
        stopSynthRef.current();
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendText(trimmed);
    setText('');
  };

  // Start recording real microphone audio (with automatic graceful fallback if mic unavailable)
  const startRecording = async () => {
    if (isRecording) return;
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    usedFallbackMicRef.current = false;
    chunksRef.current = [];

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
        } catch {
          recorder = new MediaRecorder(stream);
        }
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const url = URL.createObjectURL(blob);
          const dur = Math.max(1, recordSecondsRef.current);
          onSendVoice(url, dur, false);
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        };
        recorder.start();
      } else {
        usedFallbackMicRef.current = true;
      }
    } catch {
      // Microphone permission denied or unavailable — gracefully record a simulated audio note!
      usedFallbackMicRef.current = true;
    }

    setIsRecording(true);
    recordTimerRef.current = window.setInterval(() => {
      recordSecondsRef.current += 1;
      setRecordSeconds(recordSecondsRef.current);
      if (recordSecondsRef.current >= 12) {
        stopRecording(true);
      }
    }, 1000);
  };

  const stopRecording = (send: boolean) => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setIsRecording(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      if (!send) {
        mediaRecorderRef.current.onstop = () => {
          mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        };
      }
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    } else if (usedFallbackMicRef.current && send) {
      onSendVoice(undefined, Math.max(2, recordSecondsRef.current), true);
    }
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
  };

  const togglePlayVoice = (msg: PrivateMessage) => {
    if (playingId === msg.id) {
      audioElRef.current?.pause();
      stopSynthRef.current?.();
      setPlayingId(null);
      return;
    }

    audioElRef.current?.pause();
    stopSynthRef.current?.();
    setPlayingId(msg.id);

    if (msg.audioUrl && !msg.isSynthVoice) {
      const audio = new Audio(msg.audioUrl);
      audioElRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      audio.play().catch(() => setPlayingId(null));
    } else {
      const dur = Math.min(4, msg.audioDuration || 2.2);
      stopSynthRef.current = playSynthVoiceNote(dur);
      window.setTimeout(() => {
        setPlayingId((curr) => (curr === msg.id ? null : curr));
      }, dur * 1000);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSendPhoto(reader.result, viewOnceEnabled);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSnap3DPhoto = () => {
    const dataUrl = onCaptureWorldPhoto();
    if (dataUrl) {
      onSendPhoto(dataUrl, viewOnceEnabled);
    }
  };

  const handleOpenPhoto = (msg: PrivateMessage) => {
    if (msg.viewOnce && msg.viewed) return;
    if (!msg.imageUrl) return;
    setActivePhotoModal(msg);
  };

  const handleClosePhotoViewer = () => {
    if (activePhotoModal?.viewOnce && !activePhotoModal.viewed) {
      onConsumeViewOnce(activePhotoModal.id);
    }
    setActivePhotoModal(null);
  };

  const formatSecs = (s: number) => `0:${String(Math.max(0, Math.round(s))).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong max-w-md w-full h-[80vh] max-h-[640px] rounded-3xl flex flex-col overflow-hidden shadow-2xl border border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-slate-900/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-pink-500 flex items-center justify-center text-xl shrink-0">
              {costume?.emoji || flag?.emoji || '😊'}
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm flex items-center gap-1.5 truncate">
                <span className="truncate">{npc.name}</span>
                {flag?.emoji && <span className="text-xs">{flag.emoji}</span>}
              </div>
              <div className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                <span>
                  Chat Privado • {friendStatus === 'friends' ? 'Amigo(a)' : 'Online'} • ⏱️ apaga em 1 min
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onPoke}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-xs font-bold transition cursor-pointer"
              title="Cutucar"
            >
              👉 Cutucar
            </button>
            {friendStatus === 'none' && (
              <button
                type="button"
                onClick={onRequestFriend}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-xs font-bold transition cursor-pointer"
                title="Pedir Amizade"
              >
                🤝
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg transition cursor-pointer"
              aria-label="Fechar conversa privada"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto custom-scroll p-3.5 space-y-2.5 bg-slate-950/55"
        >
          {messages.length === 0 && (
            <div className="text-center text-xs text-slate-400 py-8 space-y-1.5">
              <div className="text-2xl">💬🎙️🔒</div>
              <p className="font-semibold text-slate-300">Conversa privada com {npc.name}</p>
              <p className="text-[11px] max-w-[260px] mx-auto">
                Mande texto, áudio ou foto 1x — cada comentário é excluído automaticamente após 1 minuto!
              </p>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.kind === 'poke' || msg.sender === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[11px] font-semibold">
                    {msg.text}
                  </span>
                </div>
              );
            }

            const isMe = msg.sender === 'me';
            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs shadow-md ${
                    isMe
                      ? 'bg-gradient-to-br from-cyan-600 to-blue-600 text-white rounded-br-sm'
                      : 'bg-slate-800/95 text-slate-100 border border-white/10 rounded-bl-sm'
                  }`}
                >
                  {/* TEXT MESSAGE */}
                  {msg.kind === 'text' && <p className="leading-relaxed break-words">{msg.text}</p>}

                  {/* VOICE NOTE MESSAGE */}
                  {msg.kind === 'voice' && (
                    <div className="flex items-center gap-2.5 min-w-[180px] py-0.5">
                      <button
                        type="button"
                        onClick={() => togglePlayVoice(msg)}
                        className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0 transition cursor-pointer"
                        aria-label={playingId === msg.id ? 'Pausar áudio' : 'Tocar áudio'}
                      >
                        {playingId === msg.id ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <div className="flex-1 flex flex-col gap-1">
                        <div className="flex items-end gap-0.5 h-4">
                          {[35, 70, 50, 95, 60, 85, 45, 75, 55, 90, 40, 65].map((barH, idx) => (
                            <span
                              key={idx}
                              style={{ height: `${barH}%` }}
                              className={`flex-1 rounded-full transition-all ${
                                playingId === msg.id ? 'bg-amber-300 animate-pulse' : 'bg-white/70'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[10px] opacity-80 font-mono">
                          <span>🎙️ Áudio de voz</span>
                          <span>{formatSecs(msg.audioDuration || 2)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PHOTO MESSAGE (NORMAL OR VIEW-ONCE) */}
                  {msg.kind === 'photo' && (
                    <div>
                      {msg.viewOnce ? (
                        msg.viewed ? (
                          <div className="flex items-center gap-2 py-1 px-1 text-slate-300/80 italic">
                            <EyeOff size={15} className="shrink-0" />
                            <span>Foto de visualização única • Aberta</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenPhoto(msg)}
                            className="flex items-center gap-2.5 py-1.5 px-2 rounded-xl bg-black/25 hover:bg-black/40 border border-white/20 transition cursor-pointer text-left"
                          >
                            <div className="w-8 h-8 rounded-full bg-pink-500/30 border border-pink-300/50 flex items-center justify-center shrink-0">
                              <Lock size={14} className="text-pink-200" />
                            </div>
                            <div>
                              <div className="font-bold text-xs flex items-center gap-1">
                                <span>Foto (Visualização única)</span>
                                <span className="px-1.5 py-0.5 rounded-full bg-pink-500 text-[9px] font-extrabold">
                                  1x
                                </span>
                              </div>
                              <div className="text-[10px] opacity-80">Toque para abrir uma vez</div>
                            </div>
                          </button>
                        )
                      ) : (
                        msg.imageUrl && (
                          <button
                            type="button"
                            onClick={() => handleOpenPhoto(msg)}
                            className="block overflow-hidden rounded-xl cursor-pointer"
                          >
                            <img
                              src={msg.imageUrl}
                              alt="Foto enviada no chat"
                              className="max-w-[210px] max-h-[160px] object-cover rounded-xl"
                            />
                          </button>
                        )
                      )}
                    </div>
                  )}

                  <div className="text-[9px] opacity-65 text-right mt-1">{msg.timestamp}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Media Controls Bar (View-Once toggle + Upload Photo + 3D Snapshot) */}
        <div className="px-3 py-1.5 border-t border-white/10 bg-slate-900/75 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition"
              title="Enviar foto da galeria"
            >
              <ImageIcon size={13} className="text-cyan-300" />
              <span>Foto</span>
            </button>
            <button
              type="button"
              onClick={handleSnap3DPhoto}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition"
              title="Tirar foto 3D agora no Moscool"
            >
              <Camera size={13} className="text-amber-300" />
              <span>Foto 3D</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setViewOnceEnabled((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
              viewOnceEnabled
                ? 'bg-pink-500/25 border border-pink-400/50 text-pink-200'
                : 'bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
            title="Ativar ou desativar foto de visualização única"
          >
            {viewOnceEnabled ? <Lock size={12} /> : <Eye size={12} />}
            <span>{viewOnceEnabled ? '1x Única ON' : 'Foto Normal'}</span>
          </button>
        </div>

        {/* Text & Voice Message Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-2.5 border-t border-white/10 bg-slate-900/95 flex items-center gap-1.5"
        >
          {isRecording ? (
            <div className="flex-1 flex items-center justify-between bg-rose-500/20 border border-rose-400/40 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                <span>Gravando áudio... {formatSecs(recordSeconds)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stopRecording(false)}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => stopRecording(true)}
                  className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Square size={11} />
                  <span>Enviar Voz</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={startRecording}
                className="p-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 border border-rose-400/30 transition cursor-pointer shrink-0"
                title="Gravar mensagem de voz"
                aria-label="Gravar mensagem de voz"
              >
                <Mic size={16} />
              </button>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Mensagem privada para ${npc.name}...`}
                className="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-pink-500 hover:brightness-110 text-white transition cursor-pointer shrink-0"
                aria-label="Enviar mensagem privada"
              >
                <Send size={16} />
              </button>
            </>
          )}
        </form>
      </div>

      {/* Fullscreen View-Once / Photo Lightbox Overlay */}
      {activePhotoModal && activePhotoModal.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex flex-col items-center justify-center p-4"
          onClick={handleClosePhotoViewer}
        >
          <div
            className="max-w-lg w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            {activePhotoModal.viewOnce && (
              <div className="px-4 py-1.5 rounded-full bg-pink-500/25 border border-pink-400/50 text-pink-200 text-xs font-bold flex items-center gap-1.5">
                <Lock size={13} />
                <span>Visualização Única (1x) — Será apagada ao fechar!</span>
              </div>
            )}
            <img
              src={activePhotoModal.imageUrl}
              alt="Visualização da foto"
              className="max-h-[70vh] max-w-full rounded-2xl border border-white/20 shadow-2xl object-contain"
            />
            <button
              type="button"
              onClick={handleClosePhotoViewer}
              className="px-6 py-2.5 rounded-xl bg-white text-slate-950 font-extrabold text-xs hover:bg-slate-200 transition cursor-pointer"
            >
              {activePhotoModal.viewOnce ? 'Fechar e Expirar Foto 🔒' : 'Fechar Foto'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
