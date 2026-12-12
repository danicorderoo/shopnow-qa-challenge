---
name: explorar-app
description: Usar al empezar el challenge o al encarar un área nueva de ShopNow: reconocimiento del repo y de la app en ejecución (funcionalidades, rutas, API, datos, tests existentes) con un charter de testing exploratorio.
---

# Reconocimiento y exploración

## 1. Repo (10 min máx.)
- `README`, `package.json` (scripts, dependencias, versión de Playwright), estructura de carpetas.
- Cómo se levanta la app, puertos, datos semilla, usuarios de prueba, variables de entorno (`.env.example`).
- Tests existentes: qué cubren, si pasan (`npm test` o el script que exista). Un test existente que falla ya es un hallazgo a investigar.
- API: rutas del backend (buscar `router`, `app.get`, `route.ts`, controllers). Anotá cuáles validan entrada y cuáles no.
- Reglas de negocio en el código: precios, descuentos, cupones, impuestos, envío, stock. Leé esas funciones con atención: ahí suelen estar los bugs plantados.

## 2. Mapa de la app
Escribí en `docs/TEST-PLAN.md` (sección "Mapa") una tabla:

| Área | Pantallas / endpoints | Reglas de negocio | Riesgo (A/M/B) |
|---|---|---|---|

## 3. Exploración guiada (charters)
Para cada área de riesgo alto, una sesión corta con este formato, registrada en `docs/exploracion.md`:
```
## Charter: Explorar <área> con <técnica> para descubrir <tipo de problema>
- Duración: 15 min
- Qué probé:
- Hallazgos (→ BUG-xxx si se confirmó):
- Preguntas / supuestos:
```
Técnicas útiles: valores límite, partición de equivalencia, tablas de decisión para descuentos, transición de estados (carrito → checkout → pedido), doble clic / doble envío, navegación atrás, recarga a mitad de flujo, dos pestañas con el mismo carrito, manipular la request (precio, cantidad, userId) desde las DevTools o con `request` de Playwright.

## 4. Con el navegador (Playwright MCP)
Si el MCP de Playwright está disponible, usalo para recorrer los flujos: tomá snapshots, probá entradas límite y verificá lo que muestra la UI contra lo que dice la regla de negocio. Guardá capturas relevantes en `docs/evidence/`.

## Salida
Mapa en el plan, charters en `docs/exploracion.md`, y cada problema confirmado reportado con la skill `reporte-de-bug`.
