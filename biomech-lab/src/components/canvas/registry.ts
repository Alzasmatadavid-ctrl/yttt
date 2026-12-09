/**
 * Referencias al lienzo visible para exportarlo (PNG) sin acoplar componentes.
 * Las rellena el componente Canvas; las lee la exportación.
 */
import type { ViewState } from '../../core/model';

export const canvasRegistry: {
  svg: SVGSVGElement | null;
  media: HTMLImageElement | HTMLVideoElement | null;
  view: ViewState | null;
  width: number;
  height: number;
} = { svg: null, media: null, view: null, width: 0, height: 0 };
