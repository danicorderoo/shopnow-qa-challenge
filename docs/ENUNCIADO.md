# Enunciado — resumen

Fuente: enunciado de The Flock (pegado en el chat) y `README.md` del template `The-Flock/shopnow-qa-challenge`. **El enunciado manda sobre el kit** (`CLAUDE.md` y las skills).

## Entregables (en la raíz del repo, en inglés como las plantillas)
| Archivo | Contenido |
|---|---|
| `ANALYSIS.md` | Preguntas al PO (priorizadas), ambigüedades y supuestos sobre `SPEC.md` |
| `BUGS.md` | Bugs con el formato del template, IDs `BUG-01`, `BUG-02`…, ordenados por prioridad |
| `tests/` | Tests de Playwright que **fallan hoy** por cada bug y pasan cuando se corrija |
| `ai/README.md` | Uso de IA: herramientas, para qué, qué se verificó y qué se descartó (obligatorio) |
| `evidence/` | Opcional: capturas y videos |
| `TESTING.md` | Solo si se usa otra herramienta de automatización además de Playwright |

Opcional: causa raíz en `app/` dentro de `BUGS.md`; fixes en commits separados (uno por bug, con el ID).

## Qué hay que hacer
1. Analizar `SPEC.md` → `ANALYSIS.md`.
2. Investigar los 3 reportes de `USER_REPORTS.md` y buscar **otros bugs no reportados** (hay varios), por UI y por API (`docs/API.md`).
3. Automatizar con Playwright (`npm test`).
4. Documentar el uso de IA.

## Reglas de los tests (los corren automáticamente)
- Nombre con el ID: `test("[BUG-03] <lo que debería pasar>", ...)`.
- `resetData` en `beforeEach`.
- Locators por `data-testid`.
- Solo UI o API documentada; **no leer ni modificar `app/`** desde los tests.
- **Sin** `test.fail`, `test.fixme`, `test.skip` ni `test.only`: los tests son planos y fallan hoy. Esto contradice la skill `test-playwright`, que pide `test.fail`, y manda el enunciado.
- No mockear la app ni cambiar la URL/puerto de `playwright.config.ts`. Solo dependencias existentes.
- No editar `README.md`.

## Entorno
- Node ≥ 22, `npm install`, `npm run dev` → http://localhost:4321. `npm run reset` restaura datos.
- Usuarios: Ana `ana@shopnow.test` / `Ana12345`, Bruno `bruno@shopnow.test` / `Bruno12345`.
- Lo que no se pueda verificar localmente (por ejemplo, el email de confirmación) va como supuesto o pregunta al PO.

## Entrega
- Repo **público** creado con "Use this template". Push de todo; se evalúa el último commit pusheado al momento de enviar.
- En la plataforma: URL del repo + 3 respuestas: qué hice, qué IA usé y para qué, qué no hice y por qué.
- El tiempo cuenta (desde "Start" hasta el envío).

## Qué evalúan
Lectura de la spec y sus huecos · bugs encontrados (sobre todo los graves) · claridad, reproducibilidad, clasificación y prioridad · que los tests detecten de verdad los bugs · uso de IA (qué se delega y cómo se verifica).

## Ajustes al kit
- `docs/TEST-PLAN.md` del kit no se usa: el enunciado no lo pide y la priorización por riesgo quedó en `ANALYSIS.md` y `BUGS.md`.
- `docs/BUGS.md` y `docs/AI-USAGE.md` del kit se reemplazan por `BUGS.md` y `ai/README.md` del template.
- La evidencia va en `evidence/` (raíz), no en `docs/evidence/`.
- Los tests van planos en `tests/<area>.spec.ts`, sin `test.fail`.
