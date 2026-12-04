import { parseBindings, serializeBindings } from '../core/input/bindings';
import { BINDINGS_STORAGE_KEY, type Bindings } from '../data/controls';
import { introStore } from './introStore';

// Guarda y carga los controles del jugador. Reutiliza el almacén del navegador (localStorage, con respaldo en memoria)
// que ya usa la cinemática; cuando exista el Sistema de guardado (0.6) se moverá allí.

/** Controles guardados (o los de por defecto si no hay nada o están rotos). */
export function loadBindings(): Bindings {
  return parseBindings(introStore.get(BINDINGS_STORAGE_KEY));
}

export function saveBindings(bindings: Bindings): void {
  introStore.set(BINDINGS_STORAGE_KEY, serializeBindings(bindings));
}
