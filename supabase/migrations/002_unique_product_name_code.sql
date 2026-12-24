-- ============================================================================
-- 002_unique_product_name_code.sql
-- 제품명 및 품목코드(비어있지 않은 경우) 중복 방지 유니크 인덱스
--
-- [사용 방법]
-- Supabase 대시보드 -> [SQL Editor] -> [+ New query]에 복사 후 [Run] 실행
-- (주의: 이미 중복된 제품명/코드가 테이블에 있다면 먼저 정리한 뒤 실행하세요.)
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_sticker_products_name
  ON public.sticker_products (lower(trim(name)));

CREATE UNIQUE INDEX IF NOT EXISTS uq_sticker_products_code
  ON public.sticker_products (lower(trim(code)))
  WHERE char_length(trim(code)) > 0;
