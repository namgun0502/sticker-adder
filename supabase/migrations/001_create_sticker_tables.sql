-- ============================================================================
-- 001_create_sticker_tables.sql
-- 잔량 롤 스티커 계산기 (sticker-adder) Supabase 초기 테이블 생성 쿼리
--
-- [사용 방법]
-- Supabase 대시보드 -> 좌측 메뉴 [SQL Editor] -> [+ New query]에
-- 이 파일의 내용을 그대로 복사해서 붙여넣고 [Run] 버튼을 눌러주세요.
-- ============================================================================

-- 1. 제품별 롤 스티커 기준 테이블
CREATE TABLE IF NOT EXISTS public.sticker_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  code TEXT NOT NULL DEFAULT '',
  new_roll_diameter_mm DOUBLE PRECISION NOT NULL CHECK (new_roll_diameter_mm > 0),
  core_outer_diameter_mm DOUBLE PRECISION NOT NULL CHECK (core_outer_diameter_mm > 0),
  new_roll_quantity INTEGER NOT NULL CHECK (new_roll_quantity > 0),
  label_length_mm DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (label_length_mm >= 0),
  label_gap_mm DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (label_gap_mm >= 0),
  across_count INTEGER NOT NULL DEFAULT 1 CHECK (across_count >= 1),
  note_thickness_um DOUBLE PRECISION NULL CHECK (note_thickness_um IS NULL OR note_thickness_um >= 0),
  memo TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sticker_products_diameter_check CHECK (new_roll_diameter_mm > core_outer_diameter_mm)
);

-- 2. 잔량 측정 이력 테이블
CREATE TABLE IF NOT EXISTS public.sticker_measurements (
  id TEXT PRIMARY KEY,
  measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  product_id TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) > 0),
  product_code TEXT NOT NULL DEFAULT '',
  measure_mode TEXT NOT NULL CHECK (measure_mode IN ('outerDiameter', 'wrapThickness')),
  measured_value_mm DOUBLE PRECISION NOT NULL CHECK (measured_value_mm >= 0),
  current_outer_diameter_mm DOUBLE PRECISION NOT NULL CHECK (current_outer_diameter_mm >= 0),
  new_roll_diameter_mm DOUBLE PRECISION NOT NULL CHECK (new_roll_diameter_mm > 0),
  core_outer_diameter_mm DOUBLE PRECISION NOT NULL CHECK (core_outer_diameter_mm > 0),
  new_roll_quantity INTEGER NOT NULL CHECK (new_roll_quantity > 0),
  pitch_mm DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (pitch_mm >= 0),
  derived_thickness_um DOUBLE PRECISION NULL,
  rounding_mode TEXT NOT NULL CHECK (rounding_mode IN ('floor', 'round', 'ceil')),
  remaining_quantity INTEGER NOT NULL CHECK (remaining_quantity >= 0),
  remaining_percent DOUBLE PRECISION NOT NULL CHECK (remaining_percent >= 0),
  remaining_length_m DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (remaining_length_m >= 0),
  memo TEXT NOT NULL DEFAULT ''
);

-- 3. 조회 속도를 높이기 위한 인덱스
CREATE INDEX IF NOT EXISTS idx_sticker_products_updated_at
  ON public.sticker_products (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_sticker_measurements_measured_at
  ON public.sticker_measurements (measured_at DESC);

-- 4. 행 수준 보안(RLS) 활성화 및 현장 공용 접근 정책
ALTER TABLE public.sticker_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sticker_measurements ENABLE ROW LEVEL SECURITY;

-- 기존 정책이 있을 경우 안전하게 교체
DROP POLICY IF EXISTS "Allow public read products" ON public.sticker_products;
DROP POLICY IF EXISTS "Allow public insert products" ON public.sticker_products;
DROP POLICY IF EXISTS "Allow public update products" ON public.sticker_products;
DROP POLICY IF EXISTS "Allow public delete products" ON public.sticker_products;

CREATE POLICY "Allow public read products"
  ON public.sticker_products FOR SELECT USING (true);
CREATE POLICY "Allow public insert products"
  ON public.sticker_products FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update products"
  ON public.sticker_products FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete products"
  ON public.sticker_products FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read measurements" ON public.sticker_measurements;
DROP POLICY IF EXISTS "Allow public insert measurements" ON public.sticker_measurements;
DROP POLICY IF EXISTS "Allow public delete measurements" ON public.sticker_measurements;

CREATE POLICY "Allow public read measurements"
  ON public.sticker_measurements FOR SELECT USING (true);
CREATE POLICY "Allow public insert measurements"
  ON public.sticker_measurements FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete measurements"
  ON public.sticker_measurements FOR DELETE USING (true);
