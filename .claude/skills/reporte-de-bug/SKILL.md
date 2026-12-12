---
name: reporte-de-bug
description: Usar cada vez que se confirma un defecto en ShopNow para agregarlo a docs/BUGS.md con pasos reproducibles, esperado vs. obtenido, severidad, prioridad y evidencia.
---

# Reporte de bug

## Antes de reportar (obligatorio)
1. **Reproducilo** al menos dos veces desde un estado limpio (recargar, datos semilla). Si no se reproduce de forma consistente, va a "Observaciones sin confirmar" con lo que sabés.
2. Confirmá que es un bug y no un supuesto tuyo: ¿lo contradice el enunciado, una regla visible en la UI, el código o el sentido común del negocio? Escribí cuál en "Referencia".
3. Buscá la causa en el código si es rápido (≤5 min): sumar el archivo y la línea hace el reporte mucho más valioso. No lo arregles salvo que el enunciado lo pida.
4. Juntá evidencia: captura, trace de Playwright o request/response en `docs/evidence/BUG-xxx-*.png|zip|txt`.

## Formato (en `docs/BUGS.md`)
```markdown
## BUG-003 — El cupón se aplica dos veces al recargar el checkout
| Campo | Valor |
|---|---|
| Severidad | Alta (pérdida de dinero) |
| Prioridad | P1 |
| Área | Checkout / Cupones |
| Caso | TC-CHK-007 |
| Entorno | Local, Chromium 160, commit abc1234 |
| Test | `tests/e2e/checkout.spec.ts` › "BUG-003 …" |

**Pasos**
1. Iniciar sesión como `cliente@shopnow.test`.
2. Agregar "Taza" ($20.00) al carrito.
3. Aplicar el cupón `DESC10` en el checkout.
4. Recargar la página.

**Esperado**: total $18.00 (10 % aplicado una vez).
**Obtenido**: total $16.20 (el descuento se aplica de nuevo).
**Referencia**: enunciado § Cupones: "un cupón por pedido".
**Causa probable**: `src/cart/applyCoupon.ts:42` no verifica si el cupón ya está aplicado.
**Evidencia**: `docs/evidence/BUG-003-recarga.png`
```

## Severidad
- **Crítica**: bloquea comprar, expone datos de otros usuarios, permite pagar menos/no pagar.
- **Alta**: cálculo incorrecto de dinero, stock inconsistente, funcionalidad principal rota con workaround difícil.
- **Media**: funcionalidad secundaria rota, validación faltante sin impacto económico directo.
- **Baja**: textos, estilos, accesibilidad menor.

## Reglas
- IDs correlativos `BUG-001`, `BUG-002`… sin reutilizar.
- Un bug por reporte. Título = síntoma observable, no la causa.
- Ordená `docs/BUGS.md` con una tabla resumen arriba (ID, título, severidad, estado del test).
- Commit: `docs(bugs): BUG-003 cupón aplicado dos veces`.
