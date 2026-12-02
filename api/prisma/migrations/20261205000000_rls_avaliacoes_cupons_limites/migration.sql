-- Mesma proteção de 20261202000000_bloquear_api_rest_supabase para as tabelas criadas depois dela.
-- As permissões de anon/authenticated já não existem (privilégios padrão revogados); o RLS fecha o resto.
ALTER TABLE "ebook_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "coupons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "coupon_uses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "throttle_counters" ENABLE ROW LEVEL SECURITY;
