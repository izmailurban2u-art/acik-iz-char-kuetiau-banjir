# SQL / RPC integration checklist (read-only)

Schema inspected in Supabase project sewsfaphyplkmzavbrer:
- orders.order_no is bigint with nextval default. Keep it numeric in the database; add # only for display.
- promo_redemptions.order_no is text, so JS lookup uses String(order.order_no).
- promo_redemptions has no one-row-per-order restriction; multiple rows per order are supported.
- promo_codes contains promo_kind, min_eligible_subtotal, reward_item_name, reward_choice and reward_quantity.
- promo_redemptions.discount_amount is numeric. Sum it only for discount-kind redemptions; FOC should be represented as a reward item, not money off.
- Existing baseline place_order_with_promo accepted one p_promo_code. Two-code checkout must wait for Sidi's final RPC contract.

Before wiring the receipt and checkout adapters, confirm: exact RPC name/signature, max two promo rules (one discount + one FOC), how reward item is inserted into order_items, redemption rows per code, failure/rollback behavior, and authoritative server-side menu/add-on pricing.

This file is a review checklist, not SQL. No SQL was executed or changed by this branch.
