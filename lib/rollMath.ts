/**
 * 잔량 롤 스티커 계산기 - 핵심 계산 엔진 (lib/rollMath.ts)
 *
 * [방법 A: 새 롤 기준 가운데 빈 공간(지관) 제외 도넛 단면적 비례 공식]
 *
 * 롤 스티커를 옆에서 보면 가운데가 뚫린 '도넛' 모양입니다.
 * 스티커 두께가 일정할 때, 실제 스티커가 감겨 있는 도넛 색칠 부분의 넓이(단면적)는
 * 스티커의 총 길이 및 총 수량에 정확히 비례합니다.
 *
 *   A(D) = π/4 × (D² - D_core²)
 *   남은 비율 = (D_cur² - D_core²) / (D_new² - D_core²)
 *   남은 수량 = N_new × 남은 비율
 */

import type {
  RollCalculationInput,
  RollCalculationResult,
  RoundingMode,
} from "./types";

/** 원의 단면적(mm²)에서 가운데 빈 공간(지관)을 뺀 도넛 넓이를 구하는 함수 */
export function calculateAnnulusAreaMm2(
  outerDiameterMm: number,
  coreOuterDiameterMm: number
): number {
  const outerSq = outerDiameterMm * outerDiameterMm;
  const coreSq = coreOuterDiameterMm * coreOuterDiameterMm;
  return (Math.PI / 4) * Math.max(0, outerSq - coreSq);
}

/** 선택된 기준(버림/반올림/올림)에 따라 수량을 정수로 변환하는 함수 */
export function applyRounding(value: number, mode: RoundingMode): number {
  if (!Number.isFinite(value)) return 0;
  // 부동소수점 오차(예: 499.9999999999)로 1장이 억울하게 줄어드는 현상을 막기 위한 미세 보정
  const epsilon = 1e-9;
  if (mode === "floor") return Math.floor(value + epsilon);
  if (mode === "ceil") return Math.ceil(value - epsilon);
  return Math.round(value);
}

/** 새 롤 기준에서 스티커 1겹의 실제 유효 두께(µm)를 참고용으로 역산하는 함수 */
export function deriveThicknessUm(params: {
  newRollDiameterMm: number;
  coreOuterDiameterMm: number;
  newRollQuantity: number;
  labelLengthMm: number;
  labelGapMm: number;
  acrossCount: number;
}): number | null {
  const {
    newRollDiameterMm,
    coreOuterDiameterMm,
    newRollQuantity,
    labelLengthMm,
    labelGapMm,
    acrossCount,
  } = params;

  const pitchMm = labelLengthMm + labelGapMm;
  const safeAcross = acrossCount > 0 ? acrossCount : 1;

  if (
    !Number.isFinite(newRollDiameterMm) ||
    !Number.isFinite(coreOuterDiameterMm) ||
    !Number.isFinite(newRollQuantity) ||
    newRollDiameterMm <= coreOuterDiameterMm ||
    coreOuterDiameterMm < 0 ||
    newRollQuantity <= 0 ||
    pitchMm <= 0
  ) {
    return null;
  }

  // 새 롤의 도넛 단면적(mm²) ÷ 감긴 총 길이(mm) = 1겹 평균 두께(mm)
  const areaMm2 = calculateAnnulusAreaMm2(newRollDiameterMm, coreOuterDiameterMm);
  const totalLengthMm = (newRollQuantity / safeAcross) * pitchMm;
  const thicknessMm = areaMm2 / totalLengthMm;

  // 보기 편하도록 마이크로미터(µm, 1mm = 1,000µm)로 변환하여 반환
  return thicknessMm * 1000;
}

/**
 * 롤 스티커 잔량 계산 메인 함수 (방법 A)
 * 입력값이 부족하거나 모순될 때는 안전한 실패 결과와 쉬운 한국어 안내를 돌려줍니다.
 */
export function calculateRemainingRoll(
  input: RollCalculationInput
): RollCalculationResult {
  const {
    newRollDiameterMm,
    coreOuterDiameterMm,
    newRollQuantity,
    measuredValueMm,
    measureMode,
    labelLengthMm,
    labelGapMm,
    acrossCount,
    roundingMode,
  } = input;

  const safePitch = Math.max(0, (labelLengthMm || 0) + (labelGapMm || 0));
  const safeAcross = acrossCount > 0 ? Math.floor(acrossCount) : 1;

  // 계산 실패 시 공통으로 돌려줄 빈 결과 생성 도우미
  const makeError = (errorMessage: string): RollCalculationResult => ({
    isValid: false,
    errorMessage,
    currentOuterDiameterMm: 0,
    currentWrapThicknessMm: 0,
    newWrapThicknessMm:
      newRollDiameterMm > coreOuterDiameterMm
        ? (newRollDiameterMm - coreOuterDiameterMm) / 2
        : 0,
    newStickerAreaMm2: calculateAnnulusAreaMm2(
      Math.max(0, newRollDiameterMm),
      Math.max(0, coreOuterDiameterMm)
    ),
    currentStickerAreaMm2: 0,
    remainingRatio: 0,
    remainingPercent: 0,
    exactRemainingQuantity: 0,
    remainingQuantity: 0,
    usedQuantity: 0,
    pitchMm: safePitch,
    newTotalLengthM:
      newRollQuantity > 0 && safePitch > 0
        ? ((newRollQuantity / safeAcross) * safePitch) / 1000
        : 0,
    remainingLengthM: 0,
    derivedThicknessUm: deriveThicknessUm({
      newRollDiameterMm,
      coreOuterDiameterMm,
      newRollQuantity,
      labelLengthMm,
      labelGapMm,
      acrossCount: safeAcross,
    }),
    naiveDiameterRatioPercent: 0,
    naiveDiameterQuantity: 0,
    naiveDifferenceQty: 0,
  });

  // 1) 기본 숫자 유효성 검사
  if (!Number.isFinite(coreOuterDiameterMm) || coreOuterDiameterMm <= 0) {
    return makeError("가운데 빈 공간(지관) 바깥 지름을 0보다 큰 숫자로 입력해 주세요.");
  }
  if (!Number.isFinite(newRollDiameterMm) || newRollDiameterMm <= 0) {
    return makeError("새 롤의 바깥 지름을 0보다 큰 숫자로 입력해 주세요.");
  }
  if (newRollDiameterMm <= coreOuterDiameterMm) {
    return makeError(
      "새 롤 바깥 지름은 가운데 빈 공간(지관) 지름보다 커야 계산할 수 있습니다."
    );
  }
  if (!Number.isFinite(newRollQuantity) || newRollQuantity <= 0) {
    return makeError("새 롤의 총 수량(장)을 1 이상으로 입력해 주세요.");
  }
  if (!Number.isFinite(measuredValueMm) || measuredValueMm < 0) {
    return makeError("현재 측정값을 0 이상의 숫자로 입력해 주세요.");
  }

  // 2) 측정 방식에 따라 '현재 바깥 지름(D_cur)'으로 통일 환산
  //    - 바깥 지름 모드: 입력한 값이 그대로 D_cur
  //    - 한쪽 감긴 두께 모드: D_cur = D_core + (한쪽 두께 × 2)
  const currentOuterDiameterMm =
    measureMode === "outerDiameter"
      ? measuredValueMm
      : coreOuterDiameterMm + measuredValueMm * 2;

  if (measureMode === "outerDiameter" && measuredValueMm === 0) {
    return makeError("남은 롤의 현재 바깥 지름을 입력해 주세요.");
  }

  if (currentOuterDiameterMm < coreOuterDiameterMm) {
    return makeError(
      `현재 측정된 지름(${formatNumber(currentOuterDiameterMm, 1)}mm)이 가운데 지관 지름(${formatNumber(coreOuterDiameterMm, 1)}mm)보다 작습니다. 지관 크기를 다시 확인해 주세요.`
    );
  }

  if (currentOuterDiameterMm > newRollDiameterMm) {
    return makeError(
      `현재 측정된 지름(${formatNumber(currentOuterDiameterMm, 1)}mm)은 등록된 새 롤 바깥 지름(${formatNumber(newRollDiameterMm, 1)}mm)보다 클 수 없습니다.`
    );
  }

  // 3) 핵심 계산: 가운데 빈 공간을 제외한 도넛 단면적 비교
  const newStickerAreaMm2 = calculateAnnulusAreaMm2(
    newRollDiameterMm,
    coreOuterDiameterMm
  );
  const currentStickerAreaMm2 = calculateAnnulusAreaMm2(
    currentOuterDiameterMm,
    coreOuterDiameterMm
  );

  const remainingRatio = currentStickerAreaMm2 / newStickerAreaMm2;
  const remainingPercent = remainingRatio * 100;
  const exactRemainingQuantity = newRollQuantity * remainingRatio;
  const remainingQuantity = applyRounding(exactRemainingQuantity, roundingMode);
  const usedQuantity = Math.max(0, newRollQuantity - remainingQuantity);

  // 4) 제품별 스티커 피치(길이+간격)를 활용한 길이(m) 계산
  const newTotalLengthM =
    safePitch > 0 ? ((newRollQuantity / safeAcross) * safePitch) / 1000 : 0;
  const remainingLengthM =
    safePitch > 0
      ? ((exactRemainingQuantity / safeAcross) * safePitch) / 1000
      : 0;

  // 5) 참고용: 새 롤 기준 자동 역산 1겹 두께 (µm)
  const derivedThicknessUm = deriveThicknessUm({
    newRollDiameterMm,
    coreOuterDiameterMm,
    newRollQuantity,
    labelLengthMm,
    labelGapMm,
    acrossCount: safeAcross,
  });

  // 6) 비교용: 가운데 빈 공간을 무시하고 단순 지름 비율만 봤을 때의 값
  const naiveRatio = currentOuterDiameterMm / newRollDiameterMm;
  const naiveDiameterRatioPercent = naiveRatio * 100;
  const naiveDiameterQuantity = applyRounding(
    newRollQuantity * naiveRatio,
    roundingMode
  );
  const naiveDifferenceQty = naiveDiameterQuantity - remainingQuantity;

  // 7) 주의 안내 (잔량이 5% 이하일 때 교체 알림)
  let warningMessage: string | undefined;
  if (remainingPercent <= 5) {
    warningMessage =
      "잔량이 5% 이하로 매우 적습니다. 곧 롤 교체가 필요할 수 있습니다.";
  }

  return {
    isValid: true,
    warningMessage,
    currentOuterDiameterMm,
    currentWrapThicknessMm: (currentOuterDiameterMm - coreOuterDiameterMm) / 2,
    newWrapThicknessMm: (newRollDiameterMm - coreOuterDiameterMm) / 2,
    newStickerAreaMm2,
    currentStickerAreaMm2,
    remainingRatio,
    remainingPercent,
    exactRemainingQuantity,
    remainingQuantity,
    usedQuantity,
    pitchMm: safePitch,
    newTotalLengthM,
    remainingLengthM,
    derivedThicknessUm,
    naiveDiameterRatioPercent,
    naiveDiameterQuantity,
    naiveDifferenceQty,
  };
}

/** 숫자를 천 단위 콤마와 지정 소수 자릿수로 보기 좋게 바꿔주는 도우미 */
export function formatNumber(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("ko-KR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/** 자주 쓰는 지관(가운데 빈 공간) 규격 프리셋 목록 */
export const CORE_PRESETS = [
  { label: "3인치 내경", value: 76.2, desc: "표준 산업용 76.2mm" },
  { label: "3인치 외경(보통)", value: 82, desc: "종이 심 두께 약 3mm 포함" },
  { label: "1.5인치 외경", value: 44, desc: "중형 롤 외경 기준" },
  { label: "1인치 내경", value: 25.4, desc: "소형 데스크탑 롤" },
] as const;
