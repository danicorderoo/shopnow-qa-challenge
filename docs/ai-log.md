# Registro de prompts

Generado automáticamente por un hook de Claude Code (`.claude/hooks/prompt-log.mjs`) con cada mensaje enviado al agente.

### 2026-12-12 12:21
> Background (from the session that started this one):
> El usuario pausó un challenge de clon de Twitter (C:\Users\soydc\Projects\twitter-clone) para hacer un ensayo de challenge de QA. Ya se creó `C:\Users\soydc\Projects\qa-ensayo`, se corrió `git init` y se instaló el kit de `C:\Users\soydc\Projects\qa-kit\instalar.ps1`. El kit dejó `.claude/` (hooks y skills: explorar-app, plan-de-pruebas, casos-de-prueba, reporte-de-bug, test-playwright, uso-de-ia), `.mcp.json` (MCP de Playwright), `CLAUDE.md`, plantillas en `docs/` y `docs/.inicio` con la hora de arranque. Todavía no hay commits. El usuario escribe en español rioplatense.
> 
> Task:
> Arrancá el challenge de QA en este repo. Primero leé `CLAUDE.md` y las skills de `.claude/skills/`. Después pedile al usuario el enunciado del challenge (todavía no está en el repo) y, cuando lo tengas, armá `docs/ENUNCIADO.md`. Seguí el flujo del kit: `docs/TEST-PLAN.md`, casos de prueba, `docs/BUGS.md` y `docs/AI-USAGE.md`. Antes de commitear nada, preguntale al usuario si quiere hacer el commit inicial del kit (`chore: configuración de QA asistida por IA`).
> 
> Shared notes folder for this group of sessions (outside the repo; read siblings' notes there, leave hand-over notes or large findings there instead of pasting them into messages): C:\Users\soydc\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_1e4aee3b-58e3-46af-9d31-aaf6964c5d6f

### 2026-12-12 12:21
> Sí, commitealo

### 2026-12-12 12:24
> <pasted_content id="5327">
> QA Challenge — ShopNow
> You are joining the QA team of ShopNow, a small e-commerce site whose team ships fast with AI agents. Bugs are reaching production. Your job: find what is broken before users do, and leave tests that keep it from happening again.
> Everything you need is in the challenge repository: https://github.com/The-Flock/shopnow-qa-challenge
> 
> 1. Click Use this template → Create a new repository, choose Public.
> 2. Clone it, run `npm install` and `npm run dev`, and follow its `README.md`.
> 
> What you deliver (in your repo)
> 
> * `ANALYSIS.md` — questions for the PO, ambiguities and assumptions.
> * `BUGS.md` — the bugs you found, reproducible, classified and prioritized.
> * `tests/` — Playwright tests that fail because of those bugs.
> * `ai/README.md` — how you used AI: tools, what for, what you verified and what you discarded. Using AI is mandatory.
> 
> Optional (doesn't affect passing): root cause in the code and fixes with tests.
> How to submit
> Push everything and submit your repository URL here, with the 3 answers. The time you take counts: we measure from Start to submission. We evaluate the latest commit at submission time.
> </pasted_content id="5327">

### 2026-12-12 12:25
> <task-notification>
> <task-id>bcy50nbz1</task-id>
> <tool-use-id>toolu_018kQNsfDgEfRjb4FhyxScrP</tool-use-id>
> <output-file>C:\Users\soydc\AppData\Local\Temp\claude\2ddf83a73f4056ca\6d4395be-60d3-41c1-a03d-d8fc0e399b42\tasks\bcy50nbz1.output</output-file>
> <status>completed</status>
> <summary>Background command "Install dependencies and Chromium" completed (exit code 0)</summary>
> </task-notification>
