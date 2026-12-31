/* Archivos de modelos. Al publicar viajan como texto (vite.config.js los convierte), porque hay visores que no sirven binarios sueltos. */
const unpack = async (data, how) => new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream(how))).arrayBuffer();
export async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`No llega ${url.split('/').pop()} (${r.status})`);
  if (/\.json(\?|$)/.test(url)) { const s = atob((await r.json()).d), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return unpack(b, 'deflate-raw'); }
  const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? unpack(b, 'gzip') : b;
}
