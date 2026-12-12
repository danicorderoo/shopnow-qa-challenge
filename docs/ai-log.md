# Registro de prompts

Generado automáticamente por un hook de Claude Code (`.claude/hooks/prompt-log.mjs`) con cada mensaje enviado al agente.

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

### 2026-12-12 12:40
> Sí, crealo y pusheá

### 2026-12-12 13:05
> Pagos e historial de otros usuarios: En BUG-03 probaste GET /api/orders/3 y /orders/3 en UI. Revisa si GET /api/payments o endpoints de detalle de orden/pago (GET /api/orders, GET /api/payments/:id, cancelaciones o acciones sobre órdenes) filtran por usuario o permiten acceder/modificar recursos de otro usuario.

### 2026-12-12 13:07
> Autenticación y roles/sesiones: ¿Qué pasa si se consulta POST /api/checkout, GET /api/orders o GET /api/payments sin sesión (sid ausente/inválido), o con una sesión expirada/alterada? Si devuelven 200 o un error ambiguo en lugar de 401, es un hallazgo rápido de comprobar.

### 2026-12-12 13:08
> Cupones inválidos, expirados, inactivos o mínimos de compra: En BUG-04 y BUG-06 atacaste apilamiento y minúsculas. Revisa qué ocurre al enviar un código inexistente, vacío o repetido en /api/checkout vs /api/coupons/validate, y si el descuento se aplica sobre subtotal antes o después de impuestos/envío (por ejemplo, si el total llega a $0.00 o negativo con 100% de descuento).

### 2026-12-12 13:10
> En BUG-05 probaste un producto con stock 2 pidiendo 5. ¿Qué pasa si un carrito tiene dos ítems del mismo producto en líneas separadas (si la API permite duplicar productId en items), o si el mismo producto se compra en dos pedidos seguidos hasta llegar exactamente a stock 0?

### 2026-12-12 13:15
> En BUG-04 mencionas evidence/verify-extra-output.txt para el total -$14.40 con 10 cupones; asegúrate de que el nombre del archivo coincida exactamente con lo que dejaste en evidence/.

### 2026-12-12 13:16
> En BUG-11 indicas que el test está en tests/cart-bugs.spec.ts ([BUG-11] order dates are shown in Argentina time); solo confirma que el archivo y el título del test(...) coincidan al carácter con las reglas de evaluación ([BUG-11] ...).

### 2026-12-12 13:23
> <pasted_content id="5327">
> Revisa el repo frente a las reglas del challenge y alinea ANALYSIS.md, BUGS.md y ai/README.md sin modificar README.md, playwright.config.ts ni la lógica de los tests en tests/.
> 
> Haz lo siguiente:
> 1. En ANALYSIS.md: organiza las preguntas para el PO (priorizadas), las ambigüedades detectadas en SPEC.md y los supuestos asumidos (incluyendo los casos ambiguos donde aplique la regla "I assume X; if the PO confirms Y, this is a bug") y lo que no pudo verificarse en el entorno local.
> 2. En BUGS.md: verifica que BUG-01 a BUG-12 mantengan el formato esperado del repo, prioridad/severidad coherentes, pasos reproducibles contra estado limpio, evidencia real en evidence/ (corrigiendo cualquier nombre de archivo si no coincide) y el nombre exacto de cada test en tests/ ([BUG-XX] ...).
> 3. En ai/README.md: documenta qué herramientas/IA usaste, en qué tareas las delegaste, qué verificaste manualmente, qué descartaste o corregiste (incluyendo falsos positivos/observaciones no reportadas como bug) y referencias/extractos reales de tu trabajo.
> 4. Revisa si hay contradicciones entre ANALYSIS.md, BUGS.md, ai/README.md y lo que hay en el repo; al final dime exactamente qué archivos tocaste y qué queda pendiente antes de hacer commit y push.
> </pasted_content id="5327">

### 2026-12-12 13:33
> Sí, commiteá y pusheá
