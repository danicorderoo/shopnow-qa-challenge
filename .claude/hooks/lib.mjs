// Utilidades compartidas por los hooks. Sin dependencias: solo Node.
import { readFileSync } from 'node:fs';

export const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();

/** Lee el JSON que Claude Code manda por stdin. Devuelve {} si no hay nada. */
export function readInput() {
  try {
    const raw = readFileSync(0, 'utf8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
