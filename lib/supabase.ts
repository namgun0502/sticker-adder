/**
 * 잔량 롤 스티커 계산기 - Supabase DB 연동 모듈 (lib/supabase.ts)
 *
 * - 환경변수(.env.local)에 설정된 Supabase 주소와 공개 키(Anon Key)를 사용합니다.
 * - DB 테이블(snake_case)과 앱 내부 타입(camelCase)을 서로 안전하게 변환해 줍니다.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { MeasurementRecord, StickerProduct } from "./types";

const RAW_ENV_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const RAW_ENV_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

let runtimeUrl = RAW_ENV_URL;
let runtimeKey = RAW_ENV_KEY;
let cachedClient: SupabaseClient | null = null;

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

/** 서버에서 전달받은 런타임 환경변수를 클라이언트에 등록 */
export function setRuntimeSupabaseConfig(url?: string, key?: string): void {
  const cleanUrl = normalizeSupabaseUrl(url || RAW_ENV_URL);
  const cleanKey = (key || RAW_ENV_KEY).trim();
  if (cleanUrl !== runtimeUrl || cleanKey !== runtimeKey) {
    runtimeUrl = cleanUrl;
    runtimeKey = cleanKey;
    cachedClient = null;
  }
}

/** 환경변수가 정상 설정되어 있는지 확인 */
export function isSupabaseConfigured(): boolean {
  return Boolean(normalizeSupabaseUrl(runtimeUrl) && runtimeKey.trim());
}

/** Supabase 클라이언트 인스턴스 반환 (설정 누락 시 null) */
export function getSupabaseClient(): SupabaseClient | null {
  const cleanUrl = normalizeSupabaseUrl(runtimeUrl);
  const cleanKey = runtimeKey.trim();
  if (!cleanUrl || !cleanKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(cleanUrl, cleanKey);
  }
  return cachedClient;
}

/** DB 행 타입 (sticker_products) */
interface ProductRow {
  id: string;
  name: string;
  code: string;
  new_roll_diameter_mm: number;
  core_outer_diameter_mm: number;
  new_roll_quantity: number;
  label_length_mm: number;
  label_gap_mm: number;
  across_count: number;
  note_thickness_um: number | null;
  memo: string;
  updated_at: string;
}

/** DB 행 타입 (sticker_measurements) */
interface MeasurementRow {
  id: string;
  measured_at: string;
  product_id: string;
  product_name: string;
  product_code: string;
  measure_mode: "outerDiameter" | "wrapThickness";
  measured_value_mm: number;
  current_outer_diameter_mm: number;
  new_roll_diameter_mm: number;
  core_outer_diameter_mm: number;
  new_roll_quantity: number;
  pitch_mm: number;
  derived_thickness_um: number | null;
  rounding_mode: "floor" | "round" | "ceil";
  remaining_quantity: number;
  remaining_percent: number;
  remaining_length_m: number;
  memo: string;
}

function rowToProduct(row: ProductRow): StickerProduct {
  return {
    id: row.id,
    name: row.name,
    code: row.code ?? "",
    newRollDiameterMm: Number(row.new_roll_diameter_mm),
    coreOuterDiameterMm: Number(row.core_outer_diameter_mm),
    newRollQuantity: Number(row.new_roll_quantity),
    labelLengthMm: Number(row.label_length_mm),
    labelGapMm: Number(row.label_gap_mm),
    acrossCount: Number(row.across_count) || 1,
    noteThicknessUm:
      row.note_thickness_um === null ? null : Number(row.note_thickness_um),
    memo: row.memo ?? "",
    updatedAt: row.updated_at,
  };
}

function productToRow(product: StickerProduct): ProductRow {
  return {
    id: product.id,
    name: product.name,
    code: product.code ?? "",
    new_roll_diameter_mm: product.newRollDiameterMm,
    core_outer_diameter_mm: product.coreOuterDiameterMm,
    new_roll_quantity: Math.round(product.newRollQuantity),
    label_length_mm: product.labelLengthMm,
    label_gap_mm: product.labelGapMm,
    across_count: Math.max(1, Math.round(product.acrossCount)),
    note_thickness_um: product.noteThicknessUm ?? null,
    memo: product.memo ?? "",
    updated_at: product.updatedAt || new Date().toISOString(),
  };
}

function rowToRecord(row: MeasurementRow): MeasurementRecord {
  return {
    id: row.id,
    measuredAt: row.measured_at,
    productId: row.product_id ?? "",
    productName: row.product_name,
    productCode: row.product_code ?? "",
    measureMode: row.measure_mode,
    measuredValueMm: Number(row.measured_value_mm),
    currentOuterDiameterMm: Number(row.current_outer_diameter_mm),
    newRollDiameterMm: Number(row.new_roll_diameter_mm),
    coreOuterDiameterMm: Number(row.core_outer_diameter_mm),
    newRollQuantity: Number(row.new_roll_quantity),
    pitchMm: Number(row.pitch_mm),
    derivedThicknessUm:
      row.derived_thickness_um === null
        ? null
        : Number(row.derived_thickness_um),
    roundingMode: row.rounding_mode,
    remainingQuantity: Number(row.remaining_quantity),
    remainingPercent: Number(row.remaining_percent),
    remainingLengthM: Number(row.remaining_length_m),
    memo: row.memo ?? "",
  };
}

function recordToRow(rec: MeasurementRecord): MeasurementRow {
  return {
    id: rec.id,
    measured_at: rec.measuredAt || new Date().toISOString(),
    product_id: rec.productId ?? "",
    product_name: rec.productName,
    product_code: rec.productCode ?? "",
    measure_mode: rec.measureMode,
    measured_value_mm: rec.measuredValueMm,
    current_outer_diameter_mm: rec.currentOuterDiameterMm,
    new_roll_diameter_mm: rec.newRollDiameterMm,
    core_outer_diameter_mm: rec.coreOuterDiameterMm,
    new_roll_quantity: Math.round(rec.newRollQuantity),
    pitch_mm: rec.pitchMm,
    derived_thickness_um: rec.derivedThicknessUm ?? null,
    rounding_mode: rec.roundingMode,
    remaining_quantity: Math.round(rec.remainingQuantity),
    remaining_percent: rec.remainingPercent,
    remaining_length_m: rec.remainingLengthM,
    memo: rec.memo ?? "",
  };
}

/** DB에서 제품 목록과 측정 이력을 한 번에 불러옵니다 */
export async function fetchAllFromDb(): Promise<{
  ok: true;
  products: StickerProduct[];
  records: MeasurementRecord[];
} | {
  ok: false;
  error: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: "Supabase 환경변수가 설정되지 않았습니다." };
  }

  const [prodRes, recRes] = await Promise.all([
    client
      .from("sticker_products")
      .select("*")
      .order("updated_at", { ascending: false }),
    client
      .from("sticker_measurements")
      .select("*")
      .order("measured_at", { ascending: false })
      .limit(500),
  ]);

  if (prodRes.error) {
    return { ok: false, error: prodRes.error.message };
  }
  if (recRes.error) {
    return { ok: false, error: recRes.error.message };
  }

  return {
    ok: true,
    products: ((prodRes.data ?? []) as ProductRow[]).map(rowToProduct),
    records: ((recRes.data ?? []) as MeasurementRow[]).map(rowToRecord),
  };
}

/** 제품 1건 추가 또는 수정(upsert) */
export async function upsertProductToDb(
  product: StickerProduct
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("sticker_products")
    .upsert(productToRow(product), { onConflict: "id" });
  return !error;
}

/** 제품 여러 건 일괄 저장(백업 복원 또는 초기 샘플 업로드용) */
export async function upsertProductsToDb(
  products: StickerProduct[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || products.length === 0) return false;
  const { error } = await client
    .from("sticker_products")
    .upsert(products.map(productToRow), { onConflict: "id" });
  return !error;
}

/** 제품 1건 삭제 */
export async function deleteProductFromDb(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("sticker_products")
    .delete()
    .eq("id", id);
  return !error;
}

/** 측정 이력 1건 저장 */
export async function insertRecordToDb(
  record: MeasurementRecord
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("sticker_measurements")
    .upsert(recordToRow(record), { onConflict: "id" });
  return !error;
}

/** 측정 이력 여러 건 일괄 저장(백업 복원용) */
export async function upsertRecordsToDb(
  records: MeasurementRecord[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || records.length === 0) return false;
  const { error } = await client
    .from("sticker_measurements")
    .upsert(records.map(recordToRow), { onConflict: "id" });
  return !error;
}

/** 측정 이력 1건 삭제 */
export async function deleteRecordFromDb(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("sticker_measurements")
    .delete()
    .eq("id", id);
  return !error;
}

/** 측정 이력 전체 비우기 */
export async function clearAllRecordsFromDb(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("sticker_measurements")
    .delete()
    .neq("id", "");
  return !error;
}
