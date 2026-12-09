import type { ReactNode } from 'react';
import { Dialog, Section } from '../ui';
import { useStore } from '../../state/store';

const COLORS: { v: string; label: ReactNode; dashed?: boolean }[] = [
  { v: '--c-seg', label: 'Segmentos' },
  { v: '--c-force', label: 'Fuerzas (continua: externa; discontinua: interna)' },
  { v: '--c-arm', label: 'Brazos de momento' },
  { v: '--c-joint', label: 'Ejes articulares' },
  { v: '--c-line', label: 'Líneas de acción' },
  { v: '--c-ref', label: 'Referencias' },
];

const TOOLS: [string, ReactNode][] = [
  ['V', 'Seleccionar'],
  ['H', 'Desplazar'],
  ['J', 'Articulación'],
  ['P', 'Punto'],
  ['S', 'Segmento: clic en nodos o en vacío; Esc termina la cadena'],
  ['F', 'Fuerza: pulsa en el punto de aplicación y arrastra (dirección y magnitud); un clic crea una fuerza vertical de 50 N'],
  ['A', 'Ángulo: tres puntos (el segundo es el vértice), segmento + fuerza o dos segmentos; con un segmento elegido, la barra de ayuda ofrece medirlo con la horizontal o la vertical'],
  ['D', 'Distancia: dos nodos, nodo + fuerza o nodo + segmento'],
  ['R', 'Referencia: arrastra'],
  ['C', 'Calibrar foto o vídeo'],
  ['Espacio', 'Reproducir el recorrido'],
  ['0', 'Encuadrar'],
  ['Supr', 'Borrar'],
  ['Ctrl+Z / Ctrl+Mayús+Z', 'Deshacer / rehacer'],
  ['Flechas', 'Mover el nodo seleccionado (Mayús ×10)'],
  ['Mayús + arrastrar un nodo', 'Gira su segmento con todo lo que cuelga'],
  ['Rueda / pellizco', 'Zoom'],
  ['Arrastrar en vacío', 'Desplazar la vista'],
];

export function HelpDialog() {
  const close = () => useStore.getState().openDialog(null);
  return (
    <Dialog
      title="Ayuda"
      size="mid"
      onClose={close}
      footer={
        <button type="button" className="btn primary" onClick={close}>
          Cerrar
        </button>
      }
    >
      <Section title="Código de color">
        <div className="help-swatches">
          {COLORS.map((c) => (
            <div key={c.v} className="help-sw">
              <span className="help-chip" style={{ color: `var(${c.v})` }} aria-hidden="true">
                <i />
                {c.v === '--c-force' && <i className="dashed" />}
              </span>
              <span>{c.label}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Convenios">
        <ul className="help-list">
          <li>Internamente todo se calcula en SI. Eje x hacia la derecha, eje y hacia arriba.</li>
          <li>Momento positivo = antihorario = +z, saliendo del plano.</li>
          <li>
            Mz = rx·Fy − ry·Fx, con r el vector desde el eje al punto de aplicación.
          </li>
          <li>
            Brazo de momento: d⊥ = |r × û|, con û la dirección de la fuerza. Por tanto |M| = F·d⊥ = |r|·F·sen θ.
          </li>
          <li>
            El brazo de momento no es la distancia al eje |r| ni la longitud del segmento, salvo que F sea perpendicular a r.
          </li>
          <li>Momento externo = suma de los momentos de las fuerzas externas sobre la parte distal.</li>
          <li>
            Momento interno necesario para el equilibrio estático = −Σ M externos; lo produce el grupo muscular de esa acción.
          </li>
        </ul>
      </Section>

      <Section title="Herramientas y atajos">
        <table className="table">
          <tbody>
            {TOOLS.map(([k, d]) => (
              <tr key={k}>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <kbd>{k}</kbd>
                </td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Limitaciones del modelo">
        <ul className="help-list">
          <li>Modelo 2D, estático o cuasi-estático.</li>
          <li>Poleas ideales, sin rozamiento.</li>
          <li>Segmentos rígidos.</li>
          <li>Las fuerzas musculares se representan como una única línea equivalente.</li>
          <li>Se ignora la inercia (aceleraciones).</li>
          <li>Los valores de los ejercicios son ejemplos mientras no introduzcas los tuyos.</li>
        </ul>
      </Section>
    </Dialog>
  );
}
