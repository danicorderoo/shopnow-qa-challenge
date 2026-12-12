# QA — guía para el agente

Challenge de QA sobre **ShopNow** (tienda online). El reloj corre desde que empezó el challenge: priorizá por riesgo y entregá algo completo antes que algo perfecto a medias. El uso de IA se evalúa: tiene que quedar claro **cómo** se usó y **cómo se verificó** lo que produjo.

## Regla de oro
**Nunca reportes un bug que no hayas reproducido.** Cada bug en `docs/BUGS.md` tiene que estar confirmado ejecutando la app (manualmente con el navegador o con un test que falla). Si algo parece un bug pero no lo pudiste reproducir, va a "Observaciones sin confirmar", no a la lista de bugs. Un bug inventado resta más de lo que suma uno real.

## Flujo de trabajo
1. **Enunciado**: leé el enunciado completo (README del repo o donde indique) y resumilo en `docs/ENUNCIADO.md`: entregables exigidos, formato, restricciones. Ante cualquier conflicto entre este archivo y el enunciado, **manda el enunciado**.
2. **Reconocimiento**: instalá y levantá la app, mapeá funcionalidades, rutas, API y tests existentes. Skill `explorar-app`.
3. **Plan**: `docs/TEST-PLAN.md` con alcance y riesgos priorizados. Skill `plan-de-pruebas`.
4. **Casos**: casos de prueba en Gherkin por área, empezando por las de mayor riesgo. Skill `casos-de-prueba`.
5. **Ejecución y bugs**: ejecutar los casos, reportar cada bug confirmado. Skill `reporte-de-bug`.
6. **Automatización**: tests de Playwright para los flujos críticos y para cada bug confirmado. Skill `test-playwright`.
7. **Cierre**: `docs/AI-USAGE.md` y README actualizados. Skill `uso-de-ia`. Commit y push.

## Reglas
- **No arregles el código de la app** salvo que el enunciado lo pida. El trabajo es encontrar, documentar y probar.
- Prioridad por riesgo de negocio: checkout y pago > carrito y precios > stock > auth y cuenta > catálogo y búsqueda > UI cosmética.
- Revisá especialmente: cálculos (totales, descuentos, impuestos, envío, redondeo), límites (cantidad 0, negativa, enorme, stock exacto), validaciones (formularios, cupones), estados (carrito vacío, sesión vencida, doble envío), seguridad básica (acceso a datos de otro usuario, manipular precio desde el cliente).
- Evidencia: capturas o trazas de Playwright en `docs/evidence/` y referenciadas desde el bug.
- Commits chicos y frecuentes, convencionales en español: `test(checkout): ...`, `docs(bugs): BUG-004 ...`.
- Si el enunciado o la app no aclaran el comportamiento esperado, anotá el supuesto en el plan y seguí; no frenes.

## Herramientas
- Playwright MCP (`.mcp.json`): podés abrir la app en un navegador y explorarla. Usalo para reconocimiento y para reproducir bugs.
- Comandos: revisá `package.json` del repo; no asumas scripts que no existen.

## Entregables (ajustar al enunciado)
- `docs/TEST-PLAN.md` · casos en `tests/features/*.feature` o `docs/` · `docs/BUGS.md` · tests en `tests/e2e/` · `docs/AI-USAGE.md` · `docs/ai-log.md` (lo llena un hook).
