import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Aperture, Camera, Download, MessageCircle, Sparkles, X, ZoomIn } from 'lucide-react';
import { PHOTO_FILTERS } from '../data/botecoData';
import type { PhotoFilterId, PhotoSnapshot } from '../types';

interface PhotoStudioModalProps {
  latestPhoto: PhotoSnapshot | null;
  album: PhotoSnapshot[];
  zoom: number;
  onChangeZoom: (z: number) => void;
  onSnapWithZoom: (z: number) => void;
  onSelectPhoto: (photo: PhotoSnapshot) => void;
  onShareToChat?: (caption: string) => void;
  onClose: () => void;
}

export const PhotoStudioModal: React.FC<PhotoStudioModalProps> = ({
  latestPhoto,
  album,
  zoom,
  onChangeZoom,
  onSnapWithZoom,
  onSelectPhoto,
  onShareToChat,
  onClose,
}) => {
  const [dof, setDof] = useState<number>(28);
  const [filterId, setFilterId] = useState<PhotoFilterId>('original');
  const [polaroidFrame, setPolaroidFrame] = useState<boolean>(true);
  const [focusX, setFocusX] = useState<number>(0.5);
  const [focusY, setFocusY] = useState<number>(0.48);
  const [renderedUrl, setRenderedUrl] = useState<string>('');
  const [sharedFlash, setSharedFlash] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const activeFilter = useMemo(
    () => PHOTO_FILTERS.find((f) => f.id === filterId) || PHOTO_FILTERS[0],
    [filterId]
  );

  // Render full studio pipeline: Optical Zoom + Radial DoF Bokeh + Retro Color Grading + Film Grain + Scanlines + Vignette + Polaroid Frame
  useEffect(() => {
    if (!latestPhoto) {
      setRenderedUrl('');
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      imgRef.current = img;

      const outW = 960;
      const outH = 540;
      const padSide = polaroidFrame ? 28 : 0;
      const padTop = polaroidFrame ? 28 : 0;
      const padBottom = polaroidFrame ? 86 : 0;

      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = outW + padSide * 2;
      canvas.height = outH + padTop + padBottom;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Polaroid paper background
      if (polaroidFrame) {
        ctx.fillStyle = '#faf8f5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Compute optical crop if user zooms live in studio
      // (Note: when snapping fresh with zoom, 3D FOV already zoomed; we apply a mild additional studio punch if zoom > 1)
      const studioScale = Math.max(1, 1 + (zoom - 1) * 0.45);
      const srcW = img.width / studioScale;
      const srcH = img.height / studioScale;
      const srcX = Math.max(0, Math.min(img.width - srcW, img.width * focusX - srcW / 2));
      const srcY = Math.max(0, Math.min(img.height - srcH, img.height * focusY - srcH / 2));

      // 1. Sharp graded base into an offscreen buffer
      const sharpCanvas = document.createElement('canvas');
      sharpCanvas.width = outW;
      sharpCanvas.height = outH;
      const sctx = sharpCanvas.getContext('2d');
      if (sctx) {
        sctx.filter = activeFilter.cssFilter !== 'none' ? activeFilter.cssFilter : 'none';
        sctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
        sctx.filter = 'none';
      }

      // 2. Draw blurred version first if DoF > 0, then mask sharp center onto it!
      ctx.save();
      ctx.beginPath();
      ctx.rect(padSide, padTop, outW, outH);
      ctx.clip();

      if (dof > 2) {
        const blurPx = (dof / 100) * 11;
        const blurCanvas = document.createElement('canvas');
        blurCanvas.width = outW;
        blurCanvas.height = outH;
        const bctx = blurCanvas.getContext('2d');
        if (bctx) {
          bctx.filter = `blur(${blurPx.toFixed(1)}px)`;
          bctx.drawImage(sharpCanvas, -blurPx, -blurPx, outW + blurPx * 2, outH + blurPx * 2);
          bctx.filter = 'none';
        }
        ctx.drawImage(blurCanvas, padSide, padTop);

        // Radial focus mask for sharp foreground subject
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = outW;
        maskCanvas.height = outH;
        const mctx = maskCanvas.getContext('2d');
        if (mctx) {
          mctx.drawImage(sharpCanvas, 0, 0);
          mctx.globalCompositeOperation = 'destination-in';
          const cx = outW * focusX;
          const cy = outH * focusY;
          const innerR = Math.min(outW, outH) * Math.max(0.14, 0.34 - (dof / 100) * 0.16);
          const outerR = Math.max(outW, outH) * Math.max(0.36, 0.62 - (dof / 100) * 0.18);
          const grad = mctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
          grad.addColorStop(0, 'rgba(0,0,0,1)');
          grad.addColorStop(0.55, 'rgba(0,0,0,0.82)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = grad;
          mctx.fillRect(0, 0, outW, outH);
        }
        ctx.drawImage(maskCanvas, padSide, padTop);
      } else {
        ctx.drawImage(sharpCanvas, padSide, padTop);
      }

      // 3. Retro color wash tint & bespoke filter light-leaks (Sépia Retrô & Neon Cyberpunk)
      if (activeFilter.overlayTint !== 'rgba(0,0,0,0)') {
        ctx.fillStyle = activeFilter.overlayTint;
        ctx.fillRect(padSide, padTop, outW, outH);
      }

      if (activeFilter.id === 'neon_cyberpunk') {
        const cyberGrad = ctx.createLinearGradient(padSide, padTop, padSide + outW, padTop + outH);
        cyberGrad.addColorStop(0, 'rgba(6, 182, 212, 0.24)');
        cyberGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.14)');
        cyberGrad.addColorStop(1, 'rgba(236, 72, 153, 0.28)');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = cyberGrad;
        ctx.fillRect(padSide, padTop, outW, outH);
        ctx.restore();

        // Neon cyberpunk luminous frame edge glow
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.lineWidth = 4;
        ctx.strokeRect(padSide + 4, padTop + 4, outW - 8, outH - 8);
      } else if (activeFilter.id === 'sepia_retro') {
        // Warm vintage sepia darkroom light leak & aged paper burn
        const sepiaLeak = ctx.createLinearGradient(padSide, padTop, padSide + outW * 0.45, padTop + outH);
        sepiaLeak.addColorStop(0, 'rgba(245, 158, 11, 0.2)');
        sepiaLeak.addColorStop(0.5, 'rgba(120, 53, 15, 0.08)');
        sepiaLeak.addColorStop(1, 'rgba(69, 26, 3, 0.22)');
        ctx.fillStyle = sepiaLeak;
        ctx.fillRect(padSide, padTop, outW, outH);
      }

      // 4. VHS & Cyberpunk Scanlines
      if (activeFilter.scanlines) {
        ctx.fillStyle =
          activeFilter.id === 'neon_cyberpunk'
            ? 'rgba(34, 211, 238, 0.12)'
            : 'rgba(0, 0, 0, 0.18)';
        for (let y = padTop; y < padTop + outH; y += 4) {
          ctx.fillRect(padSide, y, outW, 1.5);
        }
        // Subtle chromatic edge bar
        ctx.fillStyle =
          activeFilter.id === 'neon_cyberpunk'
            ? 'rgba(236, 72, 153, 0.18)'
            : 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(padSide, padTop + outH - 18, outW, 6);
      }

      // 5. Analog Film Grain
      if (activeFilter.grain > 0) {
        const grainCount = Math.floor(activeFilter.grain * 4200);
        for (let i = 0; i < grainCount; i++) {
          const gx = padSide + Math.random() * outW;
          const gy = padTop + Math.random() * outH;
          const bright = Math.random() > 0.5 ? 255 : 0;
          ctx.fillStyle = `rgba(${bright},${bright},${bright},${(activeFilter.grain * 0.28).toFixed(2)})`;
          ctx.fillRect(gx, gy, 1.8, 1.8);
        }
      }

      // 6. Optical Vignette
      if (activeFilter.vignette > 0) {
        const vGrad = ctx.createRadialGradient(
          padSide + outW / 2,
          padTop + outH / 2,
          outH * 0.34,
          padSide + outW / 2,
          padTop + outH / 2,
          outW * 0.65
        );
        vGrad.addColorStop(0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(
          1,
          activeFilter.id === 'sepia_retro'
            ? `rgba(42, 20, 4, ${activeFilter.vignette})`
            : `rgba(4,6,18,${activeFilter.vignette})`
        );
        ctx.fillStyle = vGrad;
        ctx.fillRect(padSide, padTop, outW, outH);
      }

      // 7. Retro Camera Date / Film Stamp
      if (activeFilter.stamp) {
        ctx.font = 'bold 18px monospace';
        ctx.fillStyle =
          activeFilter.id === 'neon_cyberpunk'
            ? '#22d3ee'
            : activeFilter.id === 'vhs'
            ? '#facc15'
            : activeFilter.id === 'sepia_retro'
            ? '#fde68a'
            : 'rgba(255, 226, 150, 0.9)';
        ctx.shadowColor =
          activeFilter.id === 'neon_cyberpunk' ? 'rgba(236, 72, 153, 0.95)' : 'rgba(0,0,0,0.75)';
        ctx.shadowBlur = activeFilter.id === 'neon_cyberpunk' ? 10 : 4;
        ctx.fillText(`${activeFilter.stamp}  ${latestPhoto.timestamp}`, padSide + 20, padTop + outH - 22);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // 8. Polaroid bottom caption
      if (polaroidFrame) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 22px system-ui, -apple-system, sans-serif';
        ctx.fillText(latestPhoto.locationLabel, padSide + 6, padTop + outH + 38);

        ctx.fillStyle = '#64748b';
        ctx.font = '600 14px system-ui, -apple-system, sans-serif';
        ctx.fillText(
          `MOSCOOL 3D • ${activeFilter.label} • Zoom ${zoom.toFixed(1)}x • DoF ${dof}% • ${latestPhoto.timestamp}`,
          padSide + 6,
          padTop + outH + 64
        );
      }

      try {
        setRenderedUrl(canvas.toDataURL('image/png'));
      } catch {
        setRenderedUrl(latestPhoto.dataUrl);
      }
    };
    img.src = latestPhoto.dataUrl;

    return () => {
      cancelled = true;
    };
  }, [latestPhoto, zoom, dof, activeFilter, polaroidFrame, focusX, focusY]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.15, Math.min(0.85, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.15, Math.min(0.85, (e.clientY - rect.top) / rect.height));
    setFocusX(nx);
    setFocusY(ny);
  };

  const handleShare = () => {
    if (!latestPhoto || !onShareToChat) return;
    onShareToChat(
      `📸 Tirou uma foto em ${latestPhoto.locationLabel} (${activeFilter.label}, Zoom ${zoom.toFixed(1)}x, DoF ${dof}%)!`
    );
    setSharedFlash(true);
    window.setTimeout(() => setSharedFlash(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-slate-900/95 border border-white/15 rounded-3xl w-full max-w-4xl p-4 sm:p-5 shadow-2xl max-h-[92vh] overflow-y-auto custom-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Camera size={18} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                Estúdio de Fotos &amp; Câmera Pro
              </h2>
              <p className="text-[11px] text-slate-400">
                Clique na foto para mover o ponto de foco (DoF) • Ajuste zoom e filtros retrô
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
            aria-label="Fechar estúdio"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hidden processing canvas */}
        <canvas ref={canvasRef} className="hidden" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Live Processed Preview */}
          <div className="lg:col-span-7 flex flex-col items-center">
            {latestPhoto ? (
              <div
                onClick={handleCanvasClick}
                className="relative w-full rounded-2xl overflow-hidden bg-slate-950 border border-white/10 shadow-2xl cursor-crosshair select-none"
                title="Clique na foto para mudar o foco do desfoque (DoF)"
              >
                <img
                  src={renderedUrl || latestPhoto.dataUrl}
                  alt={latestPhoto.locationLabel}
                  className="w-full h-auto block"
                />
                {dof > 5 && (
                  <div
                    style={{
                      left: `${focusX * 100}%`,
                      top: `${focusY * (polaroidFrame ? 84 : 100)}%`,
                    }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border border-cyan-300/80 shadow-[0_0_12px_rgba(34,211,238,0.5)] flex items-center justify-center"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-300" />
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full aspect-video rounded-2xl bg-slate-950/70 border border-white/10 flex flex-col items-center justify-center gap-3">
                <Camera size={32} className="text-slate-500" />
                <button
                  type="button"
                  onClick={() => onSnapWithZoom(zoom)}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Capturar Foto Agora
                </button>
              </div>
            )}

            {/* Action Buttons */}
            {latestPhoto && (
              <div className="flex flex-wrap items-center justify-center gap-2 mt-3 w-full">
                <button
                  type="button"
                  onClick={() => onSnapWithZoom(zoom)}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera size={14} />
                  <span>Nova Foto ({zoom.toFixed(1)}x)</span>
                </button>

                {onShareToChat && (
                  <button
                    type="button"
                    onClick={handleShare}
                    className="px-3.5 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle size={14} />
                    <span>{sharedFlash ? 'Postado no Chat!' : 'Postar no Chat'}</span>
                  </button>
                )}

                <a
                  href={renderedUrl || latestPhoto.dataUrl}
                  download={`moscool-${filterId}-${latestPhoto.id}.png`}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>Baixar PNG</span>
                </a>
              </div>
            )}
          </div>

          {/* Right: Optical Camera Controls & Retro Filters */}
          <div className="lg:col-span-5 flex flex-col gap-3.5 bg-slate-950/60 border border-white/10 rounded-2xl p-3.5">
            {/* Zoom Control */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <ZoomIn size={14} className="text-cyan-400" />
                  Zoom Óptico
                </span>
                <span className="font-mono font-bold text-cyan-300">{zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.1}
                value={zoom}
                onChange={(e) => onChangeZoom(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex gap-1.5">
                {[1.0, 1.5, 2.0, 2.5].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeZoom(preset)}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                      Math.abs(zoom - preset) < 0.06
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    {preset.toFixed(1)}x
                  </button>
                ))}
              </div>
            </div>

            {/* Depth of Field (DoF) Control */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Aperture size={14} className="text-amber-400" />
                  Desfoque de Fundo (DoF)
                </span>
                <span className="font-mono font-bold text-amber-300">
                  {dof === 0 ? 'Off' : `f/${(5.6 - (dof / 100) * 4.2).toFixed(1)}`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                value={dof}
                onChange={(e) => setDof(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Tudo Nítido</span>
                <span>Retrato Bokeh</span>
                <span>Cinema Suave</span>
              </div>
            </div>

            {/* Retro Filters */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-pink-400" />
                  Filtros Retrô
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={polaroidFrame}
                    onChange={(e) => setPolaroidFrame(e.target.checked)}
                    className="accent-pink-500"
                  />
                  Moldura Polaroid
                </label>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PHOTO_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterId(f.id)}
                    className={`px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition cursor-pointer border ${
                      filterId === f.id
                        ? 'bg-pink-500/20 border-pink-400 text-white'
                        : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    <div className="truncate">{f.label}</div>
                    {f.stamp && (
                      <div className="text-[9px] font-mono text-slate-400 mt-0.5">{f.stamp}</div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Session Album Strip */}
        {album.length > 0 && (
          <div className="mt-4 pt-3 border-t border-white/10">
            <div className="text-[11px] font-bold text-slate-400 mb-2">
              Álbum da Sessão ({album.length})
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {album.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onSelectPhoto(photo)}
                  className={`rounded-xl overflow-hidden border-2 transition cursor-pointer ${
                    latestPhoto?.id === photo.id
                      ? 'border-cyan-400'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.locationLabel}
                    className="w-full h-14 object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
