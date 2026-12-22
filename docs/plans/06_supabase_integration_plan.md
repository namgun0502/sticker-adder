# 06_supabase_integration_plan.md

남건의 요청에 따라 **Supabase(수파베이스)** 데이터베이스와 연동하여 여러 기기/작업자 간에 제품 기준과 측정 이력을 실시간 공유·저장하기 위한 구현 계획서입니다.

- 작성일: 2026-12-21
- Supabase 프로젝트 URL: `https://qzhgsshyhmnczmreagqd.supabase.co`
- 관련 규칙:
  - SQL 쿼리 파일은 `supabase/migrations/` 폴더에 `001_` 순서 번호를 붙여 관리
  - API 키는 소스 코드에 하드코딩하지 않고 `.env.local` 및 `.dev.vars`로 분리

---

## 1. 환경 변수 설정 (보안)

`.env.local`과 `.dev.vars`에 아래 키를 저장합니다. (`.gitignore`에 의해 GitHub에 올라가지 않습니다.)
- `NEXT_PUBLIC_SUPABASE_URL=https://qzhgsshyhmnczmreagqd.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=...`

---

## 2. 데이터베이스 테이블 설계 (`supabase/migrations/001_create_sticker_tables.sql`)

### 테이블 1: `sticker_products` (제품별 롤 스티커 기준)
- `id` (text, PK)
- `name` (text, not null) — 제품명
- `code` (text) — 품목코드
- `new_roll_diameter_mm` (double precision, not null) — 새 롤 바깥 지름
- `core_outer_diameter_mm` (double precision, not null) — 지관(빈 공간) 바깥 지름
- `new_roll_quantity` (integer, not null) — 새 롤 총 수량
- `label_length_mm` (double precision, not null) — 스티커 1장 길이
- `label_gap_mm` (double precision, not null) — 스티커 간격
- `across_count` (integer, not null, default 1) — 한 줄 열 수
- `note_thickness_um` (double precision) — 참고용 1겹 두께(µm)
- `memo` (text) — 메모
- `updated_at` (timestamptz, not null)

### 테이블 2: `sticker_measurements` (잔량 측정 이력)
- `id` (text, PK)
- `measured_at` (timestamptz, not null)
- `product_id` (text) — 연결 제품 ID
- `product_name` (text, not null)
- `product_code` (text)
- `measure_mode` (text, not null) — `outerDiameter` 또는 `wrapThickness`
- `measured_value_mm` (double precision, not null)
- `current_outer_diameter_mm` (double precision, not null)
- `new_roll_diameter_mm` (double precision, not null)
- `core_outer_diameter_mm` (double precision, not null)
- `new_roll_quantity` (integer, not null)
- `pitch_mm` (double precision, not null)
- `derived_thickness_um` (double precision)
- `rounding_mode` (text, not null)
- `remaining_quantity` (integer, not null)
- `remaining_percent` (double precision, not null)
- `remaining_length_m` (double precision, not null)
- `memo` (text)

---

## 3. 보안 및 RLS(행 수준 보안) 정책

- 두 테이블 모두 `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`를 활성화합니다.
- 별도 로그인 없이 현장 공용 계산기로 바로 쓰거나 추후 인증을 붙일 수 있도록, 초기 정책을 명확히 정의하고 모든 입력값은 프론트엔드·DB 제약 조건(`CHECK`)으로 이중 검증합니다.
- 남건이 원하시면 `memo` 등 자유 텍스트를 저장 전에 AES-GCM 암호화하는 옵션도 추가할 수 있습니다.

---

## 4. 앱 연동 방식 (`lib/supabase.ts` & `app/page.tsx`)

1. `@supabase/supabase-js` 패키지 설치
2. `lib/supabase.ts` 작성:
   - 환경변수로 Supabase 클라이언트 초기화
   - 제품 목록 조회/추가/수정/삭제 함수
   - 측정 이력 조회/추가/삭제/전체비우기 함수
   - 기존 `localStorage`에만 있던 데이터를 한 번에 Supabase로 올려주는 **"로컬 데이터 DB로 올리기"** 도우미 제공
3. `app/page.tsx` 연동:
   - 앱 시작 시 Supabase에서 제품과 이력을 불러오고, 실패/오프라인 시에는 `localStorage`로 안전하게 폴백
   - 헤더에 현재 연결 상태 표시 (`DB 연결됨` / `오프라인(로컬)`)
