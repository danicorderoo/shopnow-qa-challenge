// PreToolUse: bloquea comandos destructivos y el acceso a archivos .env.
// Salir con código 2 bloquea la herramienta y le muestra el motivo (stderr) a Claude.
import { basename } from 'node:path';
import { readInput } from './lib.mjs';

const input = readInput();
const tool = input.tool_name;
const ti = input.tool_input || {};

function block(reason) {
  process.stderr.write(`Bloqueado por hook: ${reason}\n`);
  process.exit(2);
}

const isSecretEnv = (name) =>
  /^\.env(\..+)?$/.test(name) && !/\.(example|sample|template)$/.test(name);

if (tool === 'Bash') {
  const cmd = String(ti.command || '');
  const rules = [
    [/git\s+push\b.*(--force\b|--force-with-lease\b|\s-f\b)/, 'push forzado no permitido. Hacé un commit nuevo.'],
    [/git\s+reset\s+--hard/, 'git reset --hard descarta trabajo. Pedile confirmación al usuario.'],
    [/git\s+clean\s+-[a-z]*f/, 'git clean -f borra archivos sin versionar (evidencia, notas). Pedí confirmación.'],
    [/\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i, 'rm -rf no permitido. Borrá archivos puntuales o pedí confirmación.'],
    [/(cat|less|more|head|tail|type|Get-Content)\s+[^|;&]*\.env(\.(local|production|development))?(\s|$)/, 'no se leen archivos .env.'],
  ];
  for (const [re, reason] of rules) if (re.test(cmd)) block(reason);
}

if (['Read', 'Edit', 'Write', 'MultiEdit'].includes(tool)) {
  const file = String(ti.file_path || '');
  if (file && isSecretEnv(basename(file))) block(`no se accede a ${basename(file)}.`);
}

process.exit(0);
