// UserPromptSubmit: agrega cada prompt del usuario a docs/ai-log.md con hora.
// Es la evidencia cronológica de cómo se usó la IA. No imprime nada (stdout se sumaría al contexto).
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { readInput, ROOT } from './lib.mjs';

const input = readInput();
const prompt = String(input.prompt || '').trim();

if (prompt) {
  try {
    const dir = join(ROOT, 'docs');
    const file = join(dir, 'ai-log.md');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    if (!existsSync(file)) {
      appendFileSync(
        file,
        '# Registro de prompts\n\nGenerado automáticamente por un hook de Claude Code (`.claude/hooks/prompt-log.mjs`) con cada mensaje enviado al agente.\n',
      );
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const quoted = prompt.split('\n').map((l) => `> ${l}`).join('\n');
    appendFileSync(file, `\n### ${stamp}\n${quoted}\n`);
  } catch {
    // Nunca bloquear el prompt por un error de log.
  }
}
process.exit(0);
