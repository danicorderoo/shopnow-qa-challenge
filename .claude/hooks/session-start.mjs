// SessionStart: lo que se imprime en stdout se agrega al contexto de Claude.
// Muestra el estado de git, el tiempo transcurrido y el avance de bugs.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout?.trim() || '';
const lines = ['## Contexto de la sesión'];

const branch = git(['branch', '--show-current']);
if (branch) {
  lines.push(`- Rama: ${branch}`);
  const status = git(['status', '--short']);
  lines.push(status ? `- Cambios sin commitear: ${status.split('\n').length}` : '- Árbol limpio');
  const last = git(['log', '--oneline', '-3']);
  if (last) lines.push(`- Últimos commits:\n${last.split('\n').map((s) => `  ${s}`).join('\n')}`);
}

const startFile = join(ROOT, 'docs', '.inicio');
if (existsSync(startFile)) {
  const start = new Date(readFileSync(startFile, 'utf8').trim());
  const mins = Math.round((Date.now() - start.getTime()) / 60000);
  if (!Number.isNaN(mins)) {
    lines.push(`- Tiempo desde el inicio del challenge: ${Math.floor(mins / 60)} h ${mins % 60} min. El tiempo se evalúa: priorizá.`);
  }
}

const bugs = join(ROOT, 'docs', 'BUGS.md');
if (existsSync(bugs)) {
  const n = (readFileSync(bugs, 'utf8').match(/^## BUG-\d+/gm) || []).length;
  lines.push(`- Bugs confirmados en docs/BUGS.md: ${n}`);
}

for (const f of ['ENUNCIADO.md', 'TEST-PLAN.md']) {
  if (!existsSync(join(ROOT, 'docs', f))) lines.push(`- Falta docs/${f}.`);
}

process.stdout.write(lines.join('\n') + '\n');
