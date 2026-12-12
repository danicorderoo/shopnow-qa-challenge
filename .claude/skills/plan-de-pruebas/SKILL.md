---
name: plan-de-pruebas
description: Usar para escribir o actualizar docs/TEST-PLAN.md: alcance, riesgos priorizados, estrategia, qué se prueba manual y qué se automatiza, supuestos y criterios de salida.
---

# Plan de pruebas

Partí de la plantilla `docs/TEST-PLAN.md`. Corto y accionable: el evaluador tiene que entender en 2 minutos qué se probó y por qué en ese orden.

## Contenido
1. **Objetivo y alcance**: qué entra y qué no, según `docs/ENUNCIADO.md`.
2. **Mapa de la app**: tabla de la skill `explorar-app`.
3. **Análisis de riesgo**: por área, probabilidad × impacto (Alta/Media/Baja) y justificación de una línea. Ordená de mayor a menor.
4. **Estrategia por nivel**:
   - Unit/integración: solo si el repo ya tiene la infraestructura y el enunciado lo pide.
   - API: validaciones, códigos de estado, autorización, consistencia de cálculos.
   - E2E (Playwright): flujos críticos de punta a punta (comprar con éxito, carrito, cupón, login).
   - Exploratorio: charters para áreas de riesgo alto.
5. **Técnicas**: valores límite, particiones, tablas de decisión, transición de estados, pruebas negativas.
6. **Automatización**: qué se automatiza y por qué (críticos y regresión de bugs), qué queda manual y por qué.
7. **Entorno y datos**: cómo se levanta, navegador, usuarios y datos semilla.
8. **Supuestos**: comportamiento esperado que no está especificado y cómo lo interpretaste.
9. **Criterios de salida**: todos los casos de riesgo alto ejecutados, bugs confirmados reportados con evidencia, suite automatizada corriendo en un comando.
10. **Resultados** (al final): casos ejecutados / pasados / fallados, bugs por severidad, cobertura por área.

## Reglas
- El riesgo manda el orden de trabajo, no el orden de las pantallas.
- Cada supuesto explícito, con una línea de justificación.
- Actualizá la sección de resultados al cerrar.
