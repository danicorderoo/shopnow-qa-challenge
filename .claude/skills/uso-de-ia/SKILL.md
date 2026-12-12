---
name: uso-de-ia
description: Usar al cerrar el challenge (o al final de cada etapa) para escribir docs/AI-USAGE.md: qué herramientas de IA se usaron, para qué, qué se verificó y qué se descartó o corrigió de lo que generó la IA.
---

# Documentar el uso de IA

El uso de IA es obligatorio y se evalúa. Lo que suma no es "usé IA", sino mostrar criterio: qué se le delegó, cómo se verificó y dónde se equivocó.

## Fuentes
- `docs/ai-log.md`: todos los prompts con hora (lo escribe un hook automáticamente).
- Historial de git: qué se commiteó después de cada etapa.
- `.claude/` y `CLAUDE.md`: la configuración del agente (skills y hooks) es parte de la evidencia; mencionala.

## Contenido de `docs/AI-USAGE.md`
1. **Herramientas**: Claude Code (modelo), Playwright MCP, Kiro u otras. Para qué se usó cada una.
2. **Configuración del agente**: `CLAUDE.md`, skills (lista con una línea cada una) y hooks (guard, registro de prompts, contexto de sesión). Por qué un agente único con skills en vez de varios agentes.
3. **Flujo por etapa**: tabla con etapa → qué hizo la IA → qué hice yo → cómo se verificó.
4. **Verificación**: cómo se evitó reportar bugs alucinados (reproducción manual o test que falla para cada uno), revisión de los tests generados (locators, aserciones con valores reales), ejecución de la suite.
5. **Correcciones a la IA**: ejemplos concretos donde la IA se equivocó o propuso algo descartado, y qué se hizo. Sacalos de `ai-log.md` y de los commits. Si no hubo, decilo; no inventes.
6. **Métricas**: tiempo total aproximado, bugs encontrados (cuántos detectó primero la IA y cuántos yo), tests escritos.
7. **Qué haría distinto**.

## Reglas
- Honestidad ante todo: no exageres ni inventes anécdotas.
- Concreto: citá IDs de bugs, nombres de tests y prompts reales (cortos).
- Cerrá con un commit: `docs(ia): uso de IA en el challenge`.
