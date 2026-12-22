/**
 * 잔량 롤 스티커 계산기 - 공통 타입 정의 (lib/types.ts)
 *
 * 이 파일은 제품 정보, 계산 결과, 측정 기록이
 * 어떤 모양의 데이터로 이루어지는지 미리 약속해 두는 설계도입니다.
 */

/** 남은 수량의 끝자리(소수점) 처리 방식 */
export type RoundingMode = "floor" | "round" | "ceil";

/** 현장에서 남은 롤을 재는 방법 */
export type MeasureMode = "outerDiameter" | "wrapThickness";

/** 제품별로 저장하는 롤 스티커 기준 정보 */
export interface StickerProduct {
  /** 제품 고유 식별자 (내부 구분용) */
  id: string;
  /** 제품명 (예: 진정 앰플 30ml 전면 라벨) */
  name: string;
  /** 품목코드 / SKU (선택 입력) */
  code: string;
  /** 새 롤의 바깥 전체 지름 (단위: mm) */
  newRollDiameterMm: number;
  /** 가운데 빈 공간(지관/종이 심)의 바깥 지름 (단위: mm) */
  coreOuterDiameterMm: number;
  /** 새 롤 한 개에 감겨 있는 총 스티커 수량 (단위: 장) */
  newRollQuantity: number;
  /** 스티커 1장의 감김 방향 길이 (단위: mm) */
  labelLengthMm: number;
  /** 스티커와 스티커 사이의 빈 간격/갭 (단위: mm, 없으면 0) */
  labelGapMm: number;
  /** 한 줄에 나란히 감긴 스티커 개수 (기본값: 1열) */
  acrossCount: number;
  /** 사용자가 메모해 둔 참고용 1겹 두께 (단위: µm, 선택 입력) */
  noteThicknessUm?: number | null;
  /** 추가 메모 (재질, 거래처 등) */
  memo: string;
  /** 마지막 수정 시각 (ISO 문자열) */
  updatedAt: string;
}

/** 방법 A(새 롤 기준 도넛 단면적 비례) 계산 입력값 */
export interface RollCalculationInput {
  /** 새 롤 바깥 지름 (mm) */
  newRollDiameterMm: number;
  /** 가운데 지관 바깥 지름 (mm) */
  coreOuterDiameterMm: number;
  /** 새 롤 총 수량 (장) */
  newRollQuantity: number;
  /** 현재 남은 롤 측정값 (mm) - 모드에 따라 바깥 지름 또는 한쪽 감긴 두께 */
  measuredValueMm: number;
  /** 측정 방식: 바깥 지름 직접 측정 / 한쪽 감긴 두께 측정 */
  measureMode: MeasureMode;
  /** 스티커 1장 길이 (mm) */
  labelLengthMm: number;
  /** 스티커 간격/갭 (mm) */
  labelGapMm: number;
  /** 한 줄 열 수 (기본 1열) */
  acrossCount: number;
  /** 소수점 처리 방식 */
  roundingMode: RoundingMode;
}

/** 계산 결과 (화면에 보여줄 모든 숫자 정보) */
export interface RollCalculationResult {
  /** 입력값이 계산 가능한 정상 상태인지 여부 */
  isValid: boolean;
  /** 계산 불가능할 때 보여줄 안내 메시지 */
  errorMessage?: string;
  /** 계산은 되지만 주의가 필요할 때 보여줄 안내 메시지 (예: 새 롤보다 크게 측정됨) */
  warningMessage?: string;
  /** 환산된 현재 남은 롤 바깥 지름 (mm) */
  currentOuterDiameterMm: number;
  /** 현재 남은 롤의 한쪽 감긴 두께 (mm) */
  currentWrapThicknessMm: number;
  /** 새 롤의 한쪽 감긴 두께 (mm) */
  newWrapThicknessMm: number;
  /** 새 롤에서 가운데 빈 공간을 제외한 실제 스티커 단면적 (mm²) */
  newStickerAreaMm2: number;
  /** 남은 롤에서 가운데 빈 공간을 제외한 실제 스티커 단면적 (mm²) */
  currentStickerAreaMm2: number;
  /** 소수점을 처리하기 전 정확한 남은 비율 (0 ~ 100 이상) */
  remainingRatio: number;
  /** 백분율(%)로 변환한 남은 비율 */
  remainingPercent: number;
  /** 소수점 처리 전 정확한 남은 수량 (장) */
  exactRemainingQuantity: number;
  /** 반올림/버림/올림을 적용한 최종 예상 남은 수량 (장) */
  remainingQuantity: number;
  /** 사용한 것으로 추정되는 수량 (장) */
  usedQuantity: number;
  /** 스티커 1장 피치 = 길이 + 간격 (mm) */
  pitchMm: number;
  /** 새 롤의 총 스티커 감김 길이 (m) */
  newTotalLengthM: number;
  /** 예상 남은 스티커 총 길이 (m) */
  remainingLengthM: number;
  /** 새 롤 기준에서 자동 역산된 1겹 유효 두께 (µm) */
  derivedThicknessUm: number | null;
  /**
   * [비교용] 가운데 빈 공간을 무시하고 단순 지름 비율(D_cur / D_new)로 계산한 수량
   * 도넛 넓이 계산이 왜 더 정확한지 한눈에 보여주기 위해 함께 계산합니다.
   */
  naiveDiameterRatioPercent: number;
  naiveDiameterQuantity: number;
  /** 단순 지름 계산 대비 차이 (단순값 - 실제 도넛 계산값) */
  naiveDifferenceQty: number;
}

/** 저장해 둔 잔량 측정 이력 1건 */
export interface MeasurementRecord {
  /** 기록 고유 식별자 */
  id: string;
  /** 측정 및 저장 시각 (ISO 문자열) */
  measuredAt: string;
  /** 연결된 제품 ID (직접 입력인 경우 빈 문자열) */
  productId: string;
  /** 측정 당시의 제품명 */
  productName: string;
  /** 측정 당시의 품목코드 */
  productCode: string;
  /** 측정 방식 */
  measureMode: MeasureMode;
  /** 측정한 원본 값 (mm) */
  measuredValueMm: number;
  /** 환산된 현재 바깥 지름 (mm) */
  currentOuterDiameterMm: number;
  /** 기준 새 롤 바깥 지름 (mm) */
  newRollDiameterMm: number;
  /** 기준 지관 외경 (mm) */
  coreOuterDiameterMm: number;
  /** 기준 새 롤 총 수량 (장) */
  newRollQuantity: number;
  /** 당시 스티커 피치 (mm) */
  pitchMm: number;
  /** 당시 역산된 유효 1겹 두께 (µm) */
  derivedThicknessUm: number | null;
  /** 적용된 끝자리 처리 방식 */
  roundingMode: RoundingMode;
  /** 최종 예상 남은 수량 (장) */
  remainingQuantity: number;
  /** 잔여 비율 (%) */
  remainingPercent: number;
  /** 예상 남은 길이 (m) */
  remainingLengthM: number;
  /** 기록 메모 */
  memo: string;
}

/** 앱 전체 백업 파일(JSON) 구조 */
export interface AppBackupData {
  version: number;
  exportedAt: string;
  products: StickerProduct[];
  records: MeasurementRecord[];
}
