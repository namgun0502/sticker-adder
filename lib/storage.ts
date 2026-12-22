/**
 * 잔량 롤 스티커 계산기 - 브라우저 저장소 및 백업 유틸 (lib/storage.ts)
 *
 * 별도 서버를 연결하기 전에도 바로 사용할 수 있도록
 * 사용자의 브라우저 내부(localStorage)에 안전하게 저장합니다.
 * 외부로 데이터를 전송하지 않습니다.
 */

import type {
  AppBackupData,
  MeasurementRecord,
  StickerProduct,
} from "./types";

const PRODUCTS_STORAGE_KEY = "jt_sticker_adder_products_v1";
const RECORDS_STORAGE_KEY = "jt_sticker_adder_records_v1";
const THEME_STORAGE_KEY = "jt_sticker_adder_theme_v1";

/** 처음 접속했을 때 남건이 바로 기능을 체험해 볼 수 있는 예시 제품 목록 */
export const DEFAULT_SAMPLE_PRODUCTS: StickerProduct[] = [
  {
    id: "sample-ampoule-30",
    name: "앰플 30ml 전면 라벨 (예시)",
    code: "JT-LBL-030",
    newRollDiameterMm: 210,
    coreOuterDiameterMm: 82,
    newRollQuantity: 1000,
    labelLengthMm: 80,
    labelGapMm: 3,
    acrossCount: 1,
    noteThicknessUm: null,
    memo: "예시 데이터입니다. 실제 측정값으로 수정하거나 삭제해서 사용하세요.",
    updatedAt: new Date("2026-12-21T09:00:00.000Z").toISOString(),
  },
  {
    id: "sample-seal-mini",
    name: "단상자 봉인 스티커 (예시)",
    code: "JT-LBL-001",
    newRollDiameterMm: 180,
    coreOuterDiameterMm: 82,
    newRollQuantity: 3000,
    labelLengthMm: 25,
    labelGapMm: 3,
    acrossCount: 1,
    noteThicknessUm: null,
    memo: "짧은 라벨 예시 데이터입니다.",
    updatedAt: new Date("2026-12-21T09:00:00.000Z").toISOString(),
  },
];

/** 안전한 고유 ID 생성 (구형 브라우저 환경 대응 포함) */
export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 숫자가 올바른 유한 숫자인지 확인하고 기본값을 반환 */
function toSafeNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** JSON 등에서 읽어온 제품 데이터 1건이 정상 모양인지 검증·정리 */
function normalizeProduct(raw: unknown): StickerProduct | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (!name) return null;

  const newRollDiameterMm = toSafeNumber(item.newRollDiameterMm, 0);
  const coreOuterDiameterMm = toSafeNumber(item.coreOuterDiameterMm, 0);
  const newRollQuantity = toSafeNumber(item.newRollQuantity, 0);
  if (
    newRollDiameterMm <= 0 ||
    coreOuterDiameterMm <= 0 ||
    newRollQuantity <= 0
  ) {
    return null;
  }

  return {
    id:
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : createId("prod"),
    name,
    code: typeof item.code === "string" ? item.code.trim() : "",
    newRollDiameterMm,
    coreOuterDiameterMm,
    newRollQuantity,
    labelLengthMm: Math.max(0, toSafeNumber(item.labelLengthMm, 0)),
    labelGapMm: Math.max(0, toSafeNumber(item.labelGapMm, 0)),
    acrossCount: Math.max(1, Math.floor(toSafeNumber(item.acrossCount, 1))),
    noteThicknessUm:
      item.noteThicknessUm === null || item.noteThicknessUm === undefined || item.noteThicknessUm === ""
        ? null
        : Math.max(0, toSafeNumber(item.noteThicknessUm, 0)),
    memo: typeof item.memo === "string" ? item.memo : "",
    updatedAt:
      typeof item.updatedAt === "string" && item.updatedAt
        ? item.updatedAt
        : new Date().toISOString(),
  };
}

/** JSON 등에서 읽어온 측정 이력 1건이 정상 모양인지 검증·정리 */
function normalizeRecord(raw: unknown): MeasurementRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const productName =
    typeof item.productName === "string" ? item.productName.trim() : "";
  if (!productName) return null;

  const measureMode =
    item.measureMode === "wrapThickness" ? "wrapThickness" : "outerDiameter";
  const roundingMode =
    item.roundingMode === "round" || item.roundingMode === "ceil"
      ? item.roundingMode
      : "floor";

  return {
    id:
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : createId("rec"),
    measuredAt:
      typeof item.measuredAt === "string" && item.measuredAt
        ? item.measuredAt
        : new Date().toISOString(),
    productId: typeof item.productId === "string" ? item.productId : "",
    productName,
    productCode: typeof item.productCode === "string" ? item.productCode : "",
    measureMode,
    measuredValueMm: Math.max(0, toSafeNumber(item.measuredValueMm, 0)),
    currentOuterDiameterMm: Math.max(
      0,
      toSafeNumber(item.currentOuterDiameterMm, 0)
    ),
    newRollDiameterMm: Math.max(0, toSafeNumber(item.newRollDiameterMm, 0)),
    coreOuterDiameterMm: Math.max(0, toSafeNumber(item.coreOuterDiameterMm, 0)),
    newRollQuantity: Math.max(0, toSafeNumber(item.newRollQuantity, 0)),
    pitchMm: Math.max(0, toSafeNumber(item.pitchMm, 0)),
    derivedThicknessUm:
      item.derivedThicknessUm === null || item.derivedThicknessUm === undefined
        ? null
        : Math.max(0, toSafeNumber(item.derivedThicknessUm, 0)),
    roundingMode,
    remainingQuantity: Math.max(0, toSafeNumber(item.remainingQuantity, 0)),
    remainingPercent: Math.max(0, toSafeNumber(item.remainingPercent, 0)),
    remainingLengthM: Math.max(0, toSafeNumber(item.remainingLengthM, 0)),
    memo: typeof item.memo === "string" ? item.memo : "",
  };
}

/** 저장된 제품 목록 불러오기 */
export function loadProducts(): StickerProduct[] {
  if (typeof window === "undefined") return DEFAULT_SAMPLE_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) return DEFAULT_SAMPLE_PRODUCTS;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SAMPLE_PRODUCTS;
    return parsed
      .map(normalizeProduct)
      .filter((item): item is StickerProduct => item !== null);
  } catch {
    return DEFAULT_SAMPLE_PRODUCTS;
  }
}

/** 제품 목록 저장하기 */
export function saveProducts(products: StickerProduct[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
  } catch {
    // 저장 공간 부족 또는 시크릿 모드 제한 시 앱이 죽지 않도록 방어
  }
}

/** 저장된 측정 이력 불러오기 */
export function loadRecords(): MeasurementRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeRecord)
      .filter((item): item is MeasurementRecord => item !== null);
  } catch {
    return [];
  }
}

/** 측정 이력 저장하기 */
export function saveRecords(records: MeasurementRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // 저장 공간 부족 또는 브라우저 제한 시 안전하게 무시
  }
}

/** 테마(light/dark) 불러오기 */
export function loadTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** 테마(light/dark) 저장하기 */
export function saveTheme(theme: "light" | "dark"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 무시
  }
}

/**
 * 보안 처리된 CSV 셀 변환 도우미
 * 엑셀에서 열었을 때 '=SUM(...)' 같은 수식이 멋대로 실행되는 보안 문제(Formula Injection)를 막습니다.
 */
function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeStr.replaceAll('"', '""')}"`;
}

/** 측정 이력을 엑셀 호환 CSV 파일로 내려받기 (UTF-8 BOM 포함) */
export function downloadRecordsCsv(records: MeasurementRecord[]): void {
  const headers = [
    "측정일시",
    "제품명",
    "품목코드",
    "측정방식",
    "측정값(mm)",
    "환산 바깥지름(mm)",
    "새 롤 지름(mm)",
    "지관 외경(mm)",
    "새 롤 총수량(장)",
    "피치(mm)",
    "역산 1겹 두께(µm)",
    "남은 수량(장)",
    "잔여율(%)",
    "남은 길이(m)",
    "끝자리처리",
    "메모",
  ];

  const rows = records.map((rec) => [
    new Date(rec.measuredAt).toLocaleString("ko-KR"),
    rec.productName,
    rec.productCode,
    rec.measureMode === "outerDiameter" ? "바깥지름" : "한쪽 감긴 두께",
    rec.measuredValueMm.toFixed(1),
    rec.currentOuterDiameterMm.toFixed(1),
    rec.newRollDiameterMm.toFixed(1),
    rec.coreOuterDiameterMm.toFixed(1),
    rec.newRollQuantity,
    rec.pitchMm.toFixed(1),
    rec.derivedThicknessUm !== null ? rec.derivedThicknessUm.toFixed(1) : "",
    rec.remainingQuantity,
    rec.remainingPercent.toFixed(1),
    rec.remainingLengthM > 0 ? rec.remainingLengthM.toFixed(1) : "",
    rec.roundingMode === "floor"
      ? "버림"
      : rec.roundingMode === "round"
        ? "반올림"
        : "올림",
    rec.memo,
  ]);

  const csvContent =
    "\uFEFF" +
    [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `sticker-roll-history-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** 제품 + 측정 이력 전체를 JSON 파일로 백업 다운로드 */
export function downloadBackupJson(
  products: StickerProduct[],
  records: MeasurementRecord[]
): void {
  const payload: AppBackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    products,
    records,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `sticker-adder-backup-${today}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** 업로드한 JSON 백업 파일 내용을 안전하게 검증하고 복원용 데이터로 반환 */
export function parseBackupJson(text: string): {
  ok: true;
  products: StickerProduct[];
  records: MeasurementRecord[];
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "올바른 JSON 백업 파일 형식이 아닙니다." };
    }
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.products) || !Array.isArray(obj.records)) {
      return {
        ok: false,
        error: "백업 파일 안에 제품(products) 또는 이력(records) 목록이 없습니다.",
      };
    }

    const products = obj.products
      .map(normalizeProduct)
      .filter((item): item is StickerProduct => item !== null);
    const records = obj.records
      .map(normalizeRecord)
      .filter((item): item is MeasurementRecord => item !== null);

    return { ok: true, products, records };
  } catch {
    return { ok: false, error: "파일을 읽는 중 오류가 발생했습니다. JSON 파일인지 확인해 주세요." };
  }
}
