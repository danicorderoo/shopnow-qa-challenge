---
name: test-playwright
description: Usar para escribir o mantener tests automatizados de ShopNow con Playwright (E2E de UI y de API): estructura, locators, datos, cómo documentar bugs conocidos y cómo correr la suite.
---

# Tests con Playwright

## Antes de empezar
- Si el repo ya trae Playwright o un framework de tests, **usá ese** y su configuración. No agregues otro.
- Si no trae nada: `npm init playwright@latest -- --quiet --browser=chromium --lang=ts` (o agregá `@playwright/test` y un `playwright.config.ts` mínimo). Configurá `webServer` para que la suite levante la app sola, `baseURL`, `trace: 'retain-on-failure'` y `screenshot: 'only-on-failure'`.
- Un solo comando tiene que correr todo: agregá `"test:e2e": "playwright test"` si no existe.

## Estructura
```
tests/
├─ e2e/<area>.spec.ts     UI de punta a punta
├─ api/<area>.spec.ts     endpoints con el fixture `request`
├─ pages/<Pagina>.ts      page objects solo si una pantalla se usa en 3+ tests
└─ fixtures.ts            login, datos, helpers
```

## Reglas de escritura
- Nombre del test = ID del caso + descripción: `test('TC-CHK-001 compra con un producto', …)`.
- Locators accesibles en este orden: `getByRole`, `getByLabel`, `getByText`, `getByTestId`. Nada de selectores CSS frágiles ni XPath.
- **Prohibido `waitForTimeout`**. Usá aserciones web-first (`await expect(locator).toHaveText(...)`), que reintentan solas.
- Cada test independiente: crea sus datos o parte de la semilla, no depende del orden.
- Login reutilizable con `storageState` si hay muchos tests autenticados.
- Verificá valores de negocio concretos (totales, cantidades, mensajes), no solo que "aparece algo".
- Para validar cálculos o seguridad, preferí tests de API: más rápidos y precisos (`request.post('/api/cart', { data: { price: 0 } })`).

## Bugs conocidos
Por defecto (salvo que el enunciado pida otra cosa), un test que reproduce un bug se marca como fallo esperado, así la suite queda verde y el bug queda documentado y vigilado:
```ts
test('BUG-003 el cupón no se aplica dos veces al recargar', async ({ page }) => {
  test.fail(true, 'BUG-003: el descuento se vuelve a aplicar tras recargar');
  // ... pasos y la aserción del comportamiento CORRECTO
  await expect(page.getByTestId('total')).toHaveText('$18.00');
});
```
Si el bug se corrige, Playwright avisa que el test "pasó inesperadamente".

## Correr
```bash
npx playwright test                 # todo
npx playwright test tests/e2e/checkout.spec.ts --headed
npx playwright show-report
```
Antes de cada commit, la suite completa tiene que terminar sin fallos inesperados.
