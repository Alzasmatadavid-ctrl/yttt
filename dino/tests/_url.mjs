/* Permite cargar en Node los módulos que importan archivos con ?url */
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s.endsWith('?url')) return { url: 'url:' + s, shortCircuit: true }; return n(s, c); } export async function load(u, c, n) { if (u.startsWith('url:')) return { format: 'module', source: 'export default ""', shortCircuit: true }; return n(u, c); }`));
