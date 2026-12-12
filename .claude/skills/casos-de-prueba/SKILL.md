---
name: casos-de-prueba
description: Usar para diseñar casos de prueba de un área de ShopNow en Gherkin (felices, límites, negativos y de estado), con IDs y prioridad, listos para ejecutar y automatizar.
---

# Casos de prueba en Gherkin

## Dónde
`tests/features/<area>.feature` (o lo que pida el enunciado). Un archivo por área. Idioma: el del enunciado; si no lo dice, español con `# language: es`.

## Formato
```gherkin
# language: es
@checkout
Característica: Checkout
  Como cliente quiero pagar mi carrito para recibir mis productos.

  Antecedentes:
    Dado que inicié sesión como "cliente@shopnow.test"

  @TC-CHK-001 @prioridad-alta @feliz
  Escenario: Compra con un producto y envío estándar
    Dado que tengo en el carrito 1 "Remera básica" de $10.00
    Cuando confirmo la compra con envío estándar
    Entonces veo el pedido confirmado con total $15.00

  @TC-CHK-004 @prioridad-alta @limite
  Esquema del escenario: Cantidades en el límite del stock
    Dado que "Taza" tiene stock <stock>
    Cuando agrego <cantidad> unidades al carrito
    Entonces <resultado>
    Ejemplos:
      | stock | cantidad | resultado                          |
      | 5     | 5        | el carrito tiene 5 unidades        |
      | 5     | 6        | veo un error de stock insuficiente |
      | 5     | 0        | no se agrega nada                  |
```

## Qué cubrir por área (mínimo)
- 1–2 caminos felices.
- Valores límite de cada campo numérico (0, 1, máximo, máximo+1, negativo, decimal, vacío).
- Negativos: datos inválidos, sin sesión, recurso de otro usuario.
- Estado: repetir la acción, volver atrás, recargar, sesión vencida.
- Cálculos: una tabla de decisión cuando hay combinaciones (cupón × envío × cantidad).

## Reglas
- Lenguaje de negocio, verificable: valores concretos y resultado observable.
- IDs `TC-<AREA>-<nnn>` estables: se usan en los tests de Playwright y en los bugs.
- Si un caso falla y se confirma, el bug referencia el ID del caso, y el caso lleva el tag `@bug-BUG-xxx`.
- Priorizá: escribí primero los de prioridad alta de las áreas de mayor riesgo. No escribas 40 casos si solo vas a ejecutar 15.
