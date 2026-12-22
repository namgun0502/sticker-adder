# 03_sticker_roll_calculator_plan.md

남건, 요청하신 **제니트리(Janytree) 디자인 시스템** 기반의 **잔량 롤 스티커 계산기 (`sticker-adder`)** 구현 계획서입니다.

- 작성일: 2026-12-21
- 원격 저장소: `https://github.com/namgun0502/sticker-adder.git`
- 디자인 기준: 제니트리 통합 디자인 시스템 (MASTER v3.0 / Foundation v1.0 / `jt-tokens.css` v5.0)

---

## 1. 핵심 원리: 가운데 빈 공간(지관) 제외 도넛 단면적 공식

롤 스티커를 옆에서 보면 가운데가 뚫린 도넛 모양입니다.  
지름만 단순 비교하면 바깥쪽 한 바퀴와 안쪽 한 바퀴의 길이 차이를 무시하게 되어 오차가 크게 발생합니다.  
본 앱은 **실제 스티커가 감긴 도넛 모양의 넓이(단면적)** 비례 공식을 사용합니다.

- $D_{\text{core}}$: 가운데 빈 공간(지관/종이 심) 외경 (mm)
- $D_{\text{new}}$: 새 롤의 바깥 지름 (mm)
- $D_{\text{cur}}$: 남은(현재) 롤의 바깥 지름 (mm)
- $N_{\text{new}}$: 새 롤 총 수량 (매/장)

$$\text{남은 비율(\%)} = \frac{D_{\text{cur}}^2 - D_{\text{core}}^2}{D_{\text{new}}^2 - D_{\text{core}}^2} \times 100$$

$$\text{예상 남은 수량} = N_{\text{new}} \times \frac{D_{\text{cur}}^2 - D_{\text{core}}^2}{D_{\text{new}}^2 - D_{\text{core}}^2}$$

---

## 2. 디자인 방향 (JT 디자인 시스템 v5.0)

- 정본 토큰 `JT 개발자센터_files/jt-tokens.css`를 `app/jt-tokens.css`로 원본 그대로 복사해 사용
- 공식 로고 `logo-h.svg`, `logo-h-light.svg`, `logo-mark.svg`를 `public/brand/`에 복사
- Primary Charcoal (`#1F2328`) + Accent Blue (`#305CDE`) 2톤 규칙 준수
- Pretendard(한글/본문) + Figtree(숫자 `tabular-nums`) 타이포그래피
- 라이트/다크 모드 전환 지원 (`data-theme="dark"`)
- 반응형 레이아웃 및 모바일 터치 타깃 44px 이상 준수

---

## 3. 주요 기능

1. **잔량 계산기 (메인)**:
   - 저장된 제품 기준값 원클릭 불러오기
   - 측정 방식 선택: 바깥 지름($D_{\text{cur}}$) 측정 / 감긴 두께($T$) 측정 ($D_{\text{cur}} = D_{\text{core}} + 2T$)
   - 지관 규격 프리셋 및 보조 계산기(내경 + 종이 심 두께 × 2)
   - 실시간 롤 단면 SVG 시각화 (새 롤 외곽선, 현재 잔량 도넛, 가운데 빈 공간)
   - 단순 지름 비율 대비 오차 비교 및 반올림/버림/올림 선택
2. **제품 관리**:
   - 제품별 기준값(제품명, 품목코드, 새 롤 지름, 지관 외경, 새 롤 수량, 라벨 폭·피치, 메모) 추가/수정/삭제
   - 제품별 새 롤 유효 단면적($mm^2$) 자동 계산 표시
   - 기본 샘플 데이터 제공 및 검색 기능
3. **측정 이력 & 백업**:
   - 계산 결과 저장 및 날짜별 조회
   - CSV(UTF-8 BOM) 엑셀 호환 내보내기
   - JSON 백업 및 복원
   - 안전한 삭제 확인 절차

---

## 4. 파일 구조

- `app/jt-tokens.css`: 제니트리 정본 토큰 v5.0
- `app/globals.css`: JT 토큰 기반 레이아웃 및 컴포넌트 스타일
- `app/layout.tsx`: 메타데이터 및 기본 HTML 설정
- `app/page.tsx`: 메인 진입 페이지
- `components/AppHeader.tsx`: 상단 헤더(로고, 탭, 다크모드)
- `components/RollCrossSection.tsx`: 실시간 롤 단면 SVG 시각화
- `components/CalculatorPanel.tsx`: 계산 입력 폼 및 결과 화면
- `components/ProductManager.tsx`: 제품 기준값 CRUD
- `components/HistoryPanel.tsx`: 측정 이력 및 내보내기/백업
- `lib/types.ts`: TypeScript 타입 정의
- `lib/rollMath.ts`: 도넛 단면적 계산 공식 및 입력 검증
- `lib/storage.ts`: `localStorage` 저장/불러오기 및 백업/복원
- `public/brand/*`: 제니트리 공식 로고 SVG

---

## 5. 단계별 진행 계획

1. 계획서 확인 및 동의
2. JT 디자인 자산(`jt-tokens.css`, 로고) 적용 및 `layout.tsx`/`globals.css` 설정
3. 계산 공식(`rollMath.ts`), 타입(`types.ts`), 저장소(`storage.ts`) 구현
4. UI 컴포넌트 구현 및 메인 페이지 연결
5. `npm run build` 및 `npm run cf:build` 빌드 검증
6. Git 초기화, `https://github.com/namgun0502/sticker-adder.git` 원격 연결, 스냅샷(Commit) 확인 안내 (Push는 사용자 요청 시에만 수행)

---

## 6. 보안 참고

- 초기 버전은 모든 데이터가 사용자 브라우저(`localStorage`)에만 저장되어 외부로 전송되지 않습니다.
- 향후 다수 작업자 간 데이터 공유를 위해 Supabase DB를 연동할 경우, 민감 정보 암호화 로직과 `supabase/migrations/001_...sql` 순서 규칙을 적용합니다.
