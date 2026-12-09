import { useRef } from 'react';
import { Check, NumField, Section } from '../ui';
import { useActiveScenario, useStore } from '../../state/store';
import { attachMediaFile, removeMedia } from '../../state/media';
import { canvasRegistry } from '../canvas/registry';

/** Foto o vídeo de referencia: colocación, escala y vinculación al recorrido. */
export function MediaSection() {
  const sc = useActiveScenario();
  const fileRef = useRef<HTMLInputElement>(null);
  const media = sc.media;

  const onFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    try {
      await attachMediaFile(file);
    } catch (e) {
      useStore.getState().toast(e instanceof Error ? e.message : 'No se ha podido añadir el archivo', 'error');
    }
  };

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="image/*,video/*"
      hidden
      onChange={(e) => void onFile(e.target.files?.[0])}
    />
  );

  if (!media) {
    return (
      <Section title="Foto o vídeo de referencia">
        <p className="muted" style={{ margin: '0 0 10px' }}>
          Coloca tu foto o vídeo bajo el modelo para comparar. Grábalo desde la posición de cámara indicada en la biblioteca.
        </p>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          Añadir foto o vídeo
        </button>
        {fileInput}
      </Section>
    );
  }

  const st = useStore.getState;
  const set = (recipe: (m: NonNullable<typeof media>) => void, history = true) =>
    st().updateScenario(
      (d) => {
        if (d.media) recipe(d.media);
      },
      { history },
    );

  const currentVideoTime = () => {
    const el = canvasRegistry.media;
    return el instanceof HTMLVideoElement ? el.currentTime : media.time;
  };
  const duration = () => {
    const el = canvasRegistry.media;
    return el instanceof HTMLVideoElement && Number.isFinite(el.duration) ? el.duration : null;
  };

  const remove = () => {
    const key = media.key;
    st().askConfirm({
      title: 'Quitar la foto o el vídeo',
      body: 'Se dejará de mostrar y se borrará del navegador. Los demás elementos del escenario no cambian.',
      confirmLabel: 'Quitar',
      danger: true,
      onConfirm: () => {
        st().updateScenario((d) => {
          d.media = null;
        });
        const stillUsed = st().project.scenarios.some((s) => s.media?.key === key);
        if (!stillUsed) void removeMedia(key);
      },
    });
  };

  return (
    <Section title="Foto o vídeo de referencia">
      <div style={{ display: 'grid', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{media.name}</div>
          <div className="muted">{media.kind === 'video' ? 'Vídeo' : 'Foto'} · {media.w} × {media.h} px</div>
        </div>
        <label className="field">
          <span>Opacidad</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={media.opacity}
            aria-label="Opacidad"
            onPointerDown={() => st().checkpoint()}
            onKeyDown={(e) => {
              if (!e.repeat && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) st().checkpoint();
            }}
            onChange={(e) => {
              const v = Number(e.target.value);
              set((m) => {
                m.opacity = v;
              }, false);
            }}
          />
        </label>
        <Check
          label="Espejo horizontal"
          checked={media.flipX}
          onChange={(v) =>
            set((m) => {
              m.flipX = v;
            })
          }
        />
        <div className="grid2">
          <NumField
            label="Giro"
            kind="angle"
            value={media.rot}
            onCommit={(v) =>
              set((m) => {
                m.rot = v;
              })
            }
          />
          <NumField
            label="mm por píxel"
            kind="plain"
            digits={3}
            min={0.001}
            value={media.mpp * 1000}
            onCommit={(v) =>
              set((m) => {
                m.mpp = v / 1000;
              })
            }
          />
          <NumField
            label="Centro x"
            kind="length"
            value={media.cx}
            onCommit={(v) =>
              set((m) => {
                m.cx = v;
              })
            }
          />
          <NumField
            label="Centro y"
            kind="length"
            value={media.cy}
            onCommit={(v) =>
              set((m) => {
                m.cy = v;
              })
            }
          />
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            st().setTool('calibrate');
            st().toast('Marca dos puntos de distancia conocida sobre la imagen');
          }}
        >
          Calibrar con dos puntos
        </button>

        {media.kind === 'video' && (
          <>
            <NumField
              label="Instante mostrado"
              kind="seconds"
              min={0}
              disabled={!!media.sync}
              title={media.sync ? 'Con el vídeo vinculado al recorrido, el instante lo marca la posición del recorrido' : undefined}
              value={media.time}
              onCommit={(v) =>
                set((m) => {
                  m.time = v;
                }, false)
              }
            />
            <Check
              label="Vincular al recorrido"
              checked={!!media.sync}
              onChange={(v) =>
                set((m) => {
                  if (!v) {
                    m.sync = null;
                    return;
                  }
                  const t0 = m.time;
                  const d = duration();
                  m.sync = { t0, t1: d !== null && d > t0 ? d : t0 + 5 };
                })
              }
            />
            {media.sync && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div className="row" style={{ alignItems: 'flex-end' }}>
                  <div style={{ flex: 1 }}>
                    <NumField
                      label="Segundo del inicio del recorrido"
                      kind="seconds"
                      min={0}
                      value={media.sync.t0}
                      onCommit={(v) =>
                        set((m) => {
                          if (m.sync) m.sync.t0 = v;
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      const v = currentVideoTime();
                      set((m) => {
                        if (m.sync) m.sync.t0 = v;
                      });
                    }}
                  >
                    Usar el instante actual
                  </button>
                </div>
                <div className="row" style={{ alignItems: 'flex-end' }}>
                  <div style={{ flex: 1 }}>
                    <NumField
                      label="Segundo del final"
                      kind="seconds"
                      min={0}
                      value={media.sync.t1}
                      onCommit={(v) =>
                        set((m) => {
                          if (m.sync) m.sync.t1 = v;
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      const v = currentVideoTime();
                      set((m) => {
                        if (m.sync) m.sync.t1 = v;
                      });
                    }}
                  >
                    Usar el instante actual
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <div className="row">
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            Cambiar archivo
          </button>
          <button type="button" className="btn danger" onClick={remove}>
            Quitar
          </button>
        </div>
        {fileInput}
      </div>
    </Section>
  );
}
