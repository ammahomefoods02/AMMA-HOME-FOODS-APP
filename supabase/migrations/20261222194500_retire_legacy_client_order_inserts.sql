-- Retire the unused legacy client-side checkout.
-- The current Android app places orders through the shared Amma Home Foods API.
-- Do not allow browser/mobile clients using Supabase anon/authenticated roles
-- to create order totals or line-item prices directly.
--
-- Trusted server-side code using the service_role role can continue to create
-- orders when needed. This migration is source-only until explicitly applied.

DROP POLICY IF EXISTS "users create own orders" ON public.orders;
DROP POLICY IF EXISTS "users create own order items" ON public.order_items;

REVOKE INSERT ON TABLE public.orders, public.order_items FROM anon, authenticated;
