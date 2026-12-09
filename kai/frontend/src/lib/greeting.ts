/** Saludo de Jarvis al abrir el panel: según la hora del negocio y con el nombre de pila del entrenador. */
export function jarvisGreeting(name: string | null | undefined, hour: number): string {
  const part = hour >= 6 && hour < 13 ? 'Buenos días' : hour >= 13 && hour < 21 ? 'Buenas tardes' : 'Buenas noches';
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first ? `${part}, ${first}.` : `${part}.`;
}

/** Hora (0-23) ahora mismo en la zona horaria del negocio. */
export function hourIn(timeZone: string, now = new Date()): number {
  try {
    return Number(new Intl.DateTimeFormat('es-ES', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now)) % 24;
  } catch {
    return now.getHours();
  }
}
