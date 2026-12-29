# Acik Iz Kedai — modular draft

Source baseline app.js SHA 4d43f2211c74b5708db2e8833a7e9ec6bf5bd6e6. All work is isolated on branch modular-draft-2026-12-29. Default branch app.js/index.html, live Kedai, Supabase and SQL are unchanged.

## Legacy split loading order
1. kedai-core.js
2. kedai-utils.js
3. kedai-receipt-legacy.js (temporary only; use the multi-promo adapter once Sidi confirms the RPC)
4. kedai-hours.js
5. kedai-login.js (keep username acikiz + existing 6-digit PIN)
6. kedai-dashboard.js
7. kedai-notifications.js
8. kedai-orders.js
9. kedai-sales.js
10. kedai-reports.js
11. kedai-menu-controls.js
12. kedai-promo-diskaun-page.js
13. kedai-router.js
14. kedai-auth-bootstrap.js

## New separated promo adapters
- kedai-promo-diskaun.js: discount payload validation/builder only.
- kedai-promo-foc.js: free_item payload validation/builder only.
- kedai-promo-foc-page.js: independent FOC management UI; dashboard route must call AcikIzPromoFOCPage.render({app,db,dashboard}).
- kedai-receipt-multi-promo.js: reads all promo_redemptions for an order and separates monetary discount from FOC reward; integrate only against Sidi's final SQL/RPC contract.

## Integration rules
- Load scripts as classic scripts in the order above; don't load old app.js together with split files.
- The legacy split keeps existing app functions. Utility functions were moved into kedai-utils.js without changing their implementation.
- Keep only one notification polling loop.
- Do not switch login to email/password or add password-change flow; existing PIN login remains.
- Do not wire FOC/two-code checkout until Sidi's final SQL/RPC arguments, return values and constraints are checked.
- Test all screens and buttons on browser/Android before changing the default branch.

No SQL was created or modified. No default-branch file was edited and nothing was deployed.
