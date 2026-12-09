import { useEffect, useRef } from 'react';
import type { ViewState } from '../../core/model';
import { useActiveScenario, useStore } from '../../state/store';
import { useMediaUrl } from '../../state/media';
import { canvasRegistry } from './registry';

/** Foto o vídeo de referencia bajo el modelo. */
export function MediaLayer({ view, width, height }: { view: ViewState; width: number; height: number }) {
  const sc = useActiveScenario();
  const visible = useStore((s) => s.layers.media);
  const t = useStore((s) => s.t);
  const media = sc.media;
  const url = useMediaUrl(media?.key);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const t0 = media?.sync?.t0;
  const t1 = media?.sync?.t1;
  const time = media?.time ?? 0;
  const isVideo = media?.kind === 'video';

  const applyTime = () => {
    const v = videoRef.current;
    if (!v || !isVideo) return;
    let target = t0 !== undefined && t1 !== undefined ? t0 + t * (t1 - t0) : time;
    if (Number.isFinite(v.duration) && v.duration > 0) target = Math.min(target, v.duration);
    target = Math.max(0, target);
    if (Math.abs(v.currentTime - target) > 0.001) {
      try {
        v.currentTime = target;
      } catch {
        /* aún sin metadatos */
      }
    }
  };

  useEffect(applyTime);
  useEffect(
    () => () => {
      canvasRegistry.media = null;
    },
    [],
  );

  if (!media || !visible || !url) return null;
  const sx = (media.cx - view.cx) * view.zoom + width / 2;
  const sy = height / 2 - (media.cy - view.cy) * view.zoom;
  const k = media.mpp * view.zoom;
  const style = {
    width: `${media.w}px`,
    height: `${media.h}px`,
    opacity: media.opacity,
    transform: `translate(${sx}px, ${sy}px) rotate(${-media.rot}rad) scale(${media.flipX ? -k : k}, ${k}) translate(${-media.w / 2}px, ${-media.h / 2}px)`,
  };
  return (
    <div className="media-layer" aria-hidden="true">
      {media.kind === 'video' ? (
        <video
          key={media.key}
          ref={(el) => {
            videoRef.current = el;
            canvasRegistry.media = el;
          }}
          src={url}
          muted
          playsInline
          preload="auto"
          style={style}
          onLoadedMetadata={applyTime}
        />
      ) : (
        <img
          key={media.key}
          ref={(el) => {
            canvasRegistry.media = el;
          }}
          src={url}
          alt=""
          draggable={false}
          style={style}
        />
      )}
    </div>
  );
}
