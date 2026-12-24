"use client";

import React, { useMemo, useState } from "react";
import {
  CORE_PRESETS,
  calculateRemainingRoll,
  formatNumber,
} from "@/lib/rollMath";
import type {
  MeasureMode,
  MeasurementRecord,
  RoundingMode,
  StickerProduct,
} from "@/lib/types";
import { createId } from "@/lib/storage";
import { ProductSidebar } from "./ProductSidebar";
import { RollCrossSection, type RollHighlightPart } from "./RollCrossSection";

interface CalculatorPanelProps {
  /** 등록된 제품 목록 */
  products: StickerProduct[];
  /** 제품 목록 변경(등록/수정/복제/삭제) 콜백 */
  onChangeProducts: (nextProducts: StickerProduct[]) => void;
  /** 현재 선택된 제품 ID (직접 입력 시 "") */
  selectedProductId: string;
  /** 제품 선택 변경 핸들러 */
  onSelectProduct: (productId: string) => void;
  /** 새 롤 바깥 지름 (mm) */
  newRollDiameter: string;
  onNewRollDiameterChange: (val: string) => void;
  /** 가운데 빈 공간(지관) 바깥 지름 (mm) */
  coreDiameter: string;
  onCoreDiameterChange: (val: string) => void;
  /** 새 롤 총 수량 (장) */
  newRollQuantity: string;
  onNewRollQuantityChange: (val: string) => void;
  /** 스티커 1장 길이 (mm) */
  labelLength: string;
  onLabelLengthChange: (val: string) => void;
  /** 스티커 간격/갭 (mm) */
  labelGap: string;
  onLabelGapChange: (val: string) => void;
  /** 한 줄 열 수 (기본 1열) */
  acrossCount: string;
  onAcrossCountChange: (val: string) => void;
  /** 측정 방식: 바깥 지름 / 한쪽 감긴 두께 */
  measureMode: MeasureMode;
  onMeasureModeChange: (mode: MeasureMode) => void;
  /** 측정값 (mm) */
  measuredValue: string;
  onMeasuredValueChange: (val: string) => void;
  /** 소수점 처리 방식 (기본: 버림) */
  roundingMode: RoundingMode;
  onRoundingModeChange: (mode: RoundingMode) => void;
  /** 측정 이력 저장 콜백 */
  onSaveRecord: (record: MeasurementRecord) => void;
  /** 안내 토스트 출력 */
  onNotify: (message: string) => void;
}

/**
 * 잔량 계산기 메인 화면 (components/CalculatorPanel.tsx)
 *
 * - 좌측: 간소화된 제품 목록 사이드바 (클릭 시 즉시 측정, 등록/수정/복제/삭제 지원)
 * - 가운데: 평소에는 선택된 제품 요약 + 남은 롤 측정값만 표시, '수정' 클릭 시 상세 기준 입력칸 펼침
 * - 우측: 실시간 도넛 단면도(호버 시 지름 치수선 표시) 및 예상 남은 수량 결과
 */
export function CalculatorPanel({
  products,
  onChangeProducts,
  selectedProductId,
  onSelectProduct,
  newRollDiameter,
  onNewRollDiameterChange,
  coreDiameter,
  onCoreDiameterChange,
  newRollQuantity,
  onNewRollQuantityChange,
  labelLength,
  onLabelLengthChange,
  labelGap,
  onLabelGapChange,
  acrossCount,
  onAcrossCountChange,
  measureMode,
  onMeasureModeChange,
  measuredValue,
  onMeasuredValueChange,
  roundingMode,
  onRoundingModeChange,
  onSaveRecord,
  onNotify,
}: CalculatorPanelProps) {
  // 지관 안쪽 구멍 + 종이 심 두께로 외경을 계산해 주는 보조 도구 열림 상태
  const [showCoreHelper, setShowCoreHelper] = useState(false);
  const [coreInnerInput, setCoreInnerInput] = useState("76.2");
  const [coreWallInput, setCoreWallInput] = useState("2.9");
  // 이력 저장 시 함께 남길 메모
  const [recordMemo, setRecordMemo] = useState("");
  // 입력칸 호버/포커스 시 오른쪽 단면도에서 강조할 부위
  const [highlightedPart, setHighlightedPart] =
    useState<RollHighlightPart>("none");

  // 제품 기준 수정 모드 여부 (평소에는 false로 깔끔하게 측정값만 입력)
  const [isEditingSpec, setIsEditingSpec] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editError, setEditError] = useState("");

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  // 좌측 목록에서 제품을 새로 클릭하면 수정 모드를 닫고 측정 전용 화면으로 전환
  const handleSelectFromList = (productId: string) => {
    setIsEditingSpec(false);
    setEditError("");
    setShowCoreHelper(false);
    onSelectProduct(productId);
  };

  // 제품 기준 수정 모드 열기 (세 번째 사진처럼 상세 입력칸 펼침)
  const handleOpenEditSpec = (productId?: string) => {
    const targetId = productId ?? selectedProductId;
    if (productId && productId !== selectedProductId) {
      onSelectProduct(productId);
    }
    const target = products.find((p) => p.id === targetId);
    if (!target) return;
    setEditName(target.name);
    setEditCode(target.code);
    setEditError("");
    setIsEditingSpec(true);
  };

  // 수정 취소 시 원래 제품 값으로 복원하고 접기
  const handleCancelEditSpec = () => {
    setIsEditingSpec(false);
    setEditError("");
    setShowCoreHelper(false);
    if (selectedProduct) {
      onSelectProduct(selectedProduct.id);
    }
  };

  // 수정된 제품 기준을 검증 후 저장(Supabase 자동 동기화 포함)
  const handleSaveEditSpec = () => {
    if (!selectedProduct) return;
    const trimmedName = editName.trim();
    const trimmedCode = editCode.trim();
    const dNew = Number(newRollDiameter);
    const dCore = Number(coreDiameter);
    const qty = Number(newRollQuantity);
    const len = Number(labelLength) || 0;
    const gap = Number(labelGap) || 0;
    const across = Math.max(1, Math.floor(Number(acrossCount) || 1));

    if (!trimmedName) {
      setEditError("제품명을 입력해 주세요.");
      return;
    }
    if (
      products.some(
        (p) =>
          p.id !== selectedProduct.id &&
          p.name.trim().toLowerCase() === trimmedName.toLowerCase()
      )
    ) {
      setEditError(`이미 등록된 제품명("${trimmedName}")입니다.`);
      return;
    }
    if (
      trimmedCode &&
      products.some(
        (p) =>
          p.id !== selectedProduct.id &&
          p.code.trim().toLowerCase() === trimmedCode.toLowerCase()
      )
    ) {
      setEditError(`이미 사용 중인 품목코드("${trimmedCode}")입니다.`);
      return;
    }
    if (!Number.isFinite(dCore) || dCore <= 0) {
      setEditError("가운데 빈 공간(지관) 바깥 지름을 0보다 크게 입력해 주세요.");
      return;
    }
    if (!Number.isFinite(dNew) || dNew <= dCore) {
      setEditError("새 롤 바깥 지름은 지관 지름보다 커야 합니다.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setEditError("새 롤 총 수량을 1장 이상 입력해 주세요.");
      return;
    }

    const updated: StickerProduct = {
      ...selectedProduct,
      name: trimmedName,
      code: trimmedCode,
      newRollDiameterMm: dNew,
      coreOuterDiameterMm: dCore,
      newRollQuantity: qty,
      labelLengthMm: len,
      labelGapMm: gap,
      acrossCount: across,
      updatedAt: new Date().toISOString(),
    };

    onChangeProducts(
      products.map((p) => (p.id === selectedProduct.id ? updated : p))
    );
    setIsEditingSpec(false);
    setEditError("");
    setShowCoreHelper(false);
    onNotify(`"${trimmedName}" 기준 정보를 저장했습니다.`);
  };

  // 등록된 새 롤 바깥 지름을 넘지 않도록 현재 측정 방식에 맞는 최대 입력 가능값 계산
  const maxMeasuredMm = useMemo(() => {
    const newDia = Number(newRollDiameter);
    const coreDia = Number(coreDiameter);
    if (!Number.isFinite(newDia) || newDia <= 0) return undefined;
    if (measureMode === "outerDiameter") {
      return newDia;
    }
    if (Number.isFinite(coreDia) && coreDia > 0 && newDia > coreDia) {
      return Math.floor(((newDia - coreDia) / 2) * 10) / 10;
    }
    return undefined;
  }, [newRollDiameter, coreDiameter, measureMode]);

  // 측정값 입력 시 새 롤 기준 최대치를 넘지 않도록 자동 제한
  const handleMeasuredValueInput = (rawValue: string) => {
    if (rawValue === "") {
      onMeasuredValueChange("");
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) {
      onMeasuredValueChange(rawValue);
      return;
    }
    if (parsed < 0) {
      onMeasuredValueChange("0");
      return;
    }
    if (maxMeasuredMm !== undefined && parsed > maxMeasuredMm) {
      onMeasuredValueChange(String(maxMeasuredMm));
      return;
    }
    onMeasuredValueChange(rawValue);
  };

  // 실시간 계산 실행
  const result = useMemo(() => {
    return calculateRemainingRoll({
      newRollDiameterMm: Number(newRollDiameter),
      coreOuterDiameterMm: Number(coreDiameter),
      newRollQuantity: Number(newRollQuantity),
      measuredValueMm: Number(measuredValue),
      measureMode,
      labelLengthMm: Number(labelLength) || 0,
      labelGapMm: Number(labelGap) || 0,
      acrossCount: Number(acrossCount) || 1,
      roundingMode,
    });
  }, [
    newRollDiameter,
    coreDiameter,
    newRollQuantity,
    measuredValue,
    measureMode,
    labelLength,
    labelGap,
    acrossCount,
    roundingMode,
  ]);

  // 보조 도구: 안쪽 지름 + (종이 심 두께 × 2) 적용
  const handleApplyCoreHelper = () => {
    const inner = Number(coreInnerInput);
    const wall = Number(coreWallInput);
    if (
      Number.isFinite(inner) &&
      Number.isFinite(wall) &&
      inner > 0 &&
      wall >= 0
    ) {
      const outer = Math.round((inner + wall * 2) * 10) / 10;
      onCoreDiameterChange(String(outer));
      setShowCoreHelper(false);
    }
  };

  // 현재 계산 결과를 측정 이력에 저장
  const handleSaveHistory = () => {
    if (!result.isValid) return;
    const record: MeasurementRecord = {
      id: createId("rec"),
      measuredAt: new Date().toISOString(),
      productId: selectedProduct ? selectedProduct.id : "",
      productName: selectedProduct ? selectedProduct.name : "직접 입력 롤",
      productCode: selectedProduct ? selectedProduct.code : "",
      measureMode,
      measuredValueMm: Number(measuredValue),
      currentOuterDiameterMm: result.currentOuterDiameterMm,
      newRollDiameterMm: Number(newRollDiameter),
      coreOuterDiameterMm: Number(coreDiameter),
      newRollQuantity: Number(newRollQuantity),
      pitchMm: result.pitchMm,
      derivedThicknessUm: result.derivedThicknessUm,
      roundingMode,
      remainingQuantity: result.remainingQuantity,
      remainingPercent: result.remainingPercent,
      remainingLengthM: result.remainingLengthM,
      memo: recordMemo.trim(),
    };
    onSaveRecord(record);
    setRecordMemo("");
  };

  // 상세 기준 입력칸을 보여줄지 여부 ('직접 입력'이거나 '수정' 버튼을 눌렀을 때만 펼침)
  const showDetailFields = !selectedProduct || isEditingSpec;

  return (
    <div className="jt-calc-grid">
      {/* 좌측: 간소화된 제품 목록 사이드바 */}
      <ProductSidebar
        products={products}
        selectedProductId={selectedProductId}
        onSelectProduct={handleSelectFromList}
        onEditProduct={(id) => handleOpenEditSpec(id)}
        onChangeProducts={onChangeProducts}
        onNotify={onNotify}
      />

      {/* 가운데: 제품 기준(평소엔 요약, 수정 클릭 시 펼침) + 남은 롤 측정값 입력 */}
      <section className="jt-card" aria-label="제품 기준 및 측정값 입력">
        <div className="jt-card-header">
          <div>
            <h2 className="jt-card-title">1. 제품 기준 및 측정값 입력</h2>
            <p className="jt-card-desc">
              {selectedProduct && !isEditingSpec
                ? "선택한 제품의 기준이 적용되었습니다. 남은 롤만 재서 입력하세요."
                : "새 롤 기준(지름·지관·수량)과 남은 롤 측정값을 입력하세요."}
            </p>
          </div>

          {selectedProduct && !isEditingSpec && (
            <button
              type="button"
              className="jt-btn jt-btn-edit jt-btn-sm"
              onClick={() => handleOpenEditSpec(selectedProduct.id)}
            >
              기준 수정
            </button>
          )}
        </div>

        {/* 평소(제품 선택 + 수정 모드 아님): 깔끔한 요약 카드만 표시 */}
        {selectedProduct && !isEditingSpec && (
          <div
            style={{
              padding: "14px 16px",
              borderRadius: "var(--r-md)",
              backgroundColor: "var(--color-bg-layout)",
              border: "1px solid var(--color-border)",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <strong style={{ fontSize: "var(--fs-base)" }}>
                {selectedProduct.name}
              </strong>
              {selectedProduct.code && (
                <span className="jt-tag jt-tag-accent jt-num">
                  {selectedProduct.code}
                </span>
              )}
            </div>

            <div
              className="jt-num"
              style={{
                marginTop: "10px",
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "8px",
                fontSize: "var(--fs-xs)",
              }}
            >
              <div>
                <div style={{ color: "var(--color-text-secondary)" }}>
                  새 롤 지름
                </div>
                <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)" }}>
                  {selectedProduct.newRollDiameterMm} mm
                </div>
              </div>
              <div>
                <div style={{ color: "var(--color-text-secondary)" }}>
                  지관(빈 공간)
                </div>
                <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)" }}>
                  {selectedProduct.coreOuterDiameterMm} mm
                </div>
              </div>
              <div>
                <div style={{ color: "var(--color-text-secondary)" }}>
                  새 롤 수량
                </div>
                <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)" }}>
                  {formatNumber(selectedProduct.newRollQuantity)} 장
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 수정 버튼 클릭 시 또는 직접 입력 시: 세 번째 사진처럼 상세 기준 입력칸 펼침 */}
        {showDetailFields && (
          <div style={{ marginBottom: "24px" }}>
            {editError && (
              <div
                className="jt-alert jt-alert-error"
                style={{ marginBottom: "14px" }}
                role="alert"
              >
                {editError}
              </div>
            )}

            <div className="jt-form-grid">
              {isEditingSpec && selectedProduct && (
                <>
                  <div className="jt-field">
                    <label htmlFor="edit-prod-name" className="jt-label">
                      <span>
                        제품명<span className="jt-label-req">*</span>
                      </span>
                    </label>
                    <input
                      id="edit-prod-name"
                      type="text"
                      className="jt-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>

                  <div className="jt-field">
                    <label htmlFor="edit-prod-code" className="jt-label">
                      <span>품목코드 (선택)</span>
                    </label>
                    <input
                      id="edit-prod-code"
                      type="text"
                      className="jt-input jt-num"
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div
                className="jt-field"
                onMouseEnter={() => setHighlightedPart("newOuter")}
                onMouseLeave={() => setHighlightedPart("none")}
                onFocus={() => setHighlightedPart("newOuter")}
                onBlur={() => setHighlightedPart("none")}
              >
                <label htmlFor="new-roll-diameter" className="jt-label">
                  <span>
                    새 롤 바깥 지름<span className="jt-label-req">*</span>
                  </span>
                </label>
                <div className="jt-input-wrap">
                  <input
                    id="new-roll-diameter"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="1"
                    className="jt-input jt-input-num"
                    value={newRollDiameter}
                    onChange={(e) => onNewRollDiameterChange(e.target.value)}
                    placeholder="예: 210"
                  />
                  <span className="jt-input-unit">mm</span>
                </div>
              </div>

              <div className="jt-field">
                <label htmlFor="new-roll-qty" className="jt-label">
                  <span>
                    새 롤 총 수량<span className="jt-label-req">*</span>
                  </span>
                </label>
                <div className="jt-input-wrap">
                  <input
                    id="new-roll-qty"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    className="jt-input jt-input-num"
                    value={newRollQuantity}
                    onChange={(e) => onNewRollQuantityChange(e.target.value)}
                    placeholder="예: 1000"
                  />
                  <span className="jt-input-unit">장</span>
                </div>
              </div>

              {/* 가운데 빈 공간(지관) 외경 */}
              <div
                className="jt-field jt-field-full"
                onMouseEnter={() => setHighlightedPart("coreOuter")}
                onMouseLeave={() => setHighlightedPart("none")}
                onFocus={() => setHighlightedPart("coreOuter")}
                onBlur={() => setHighlightedPart("none")}
              >
                <label htmlFor="core-diameter" className="jt-label">
                  <span>
                    가운데 빈 공간(지관) 바깥 지름
                    <span className="jt-label-req">*</span>
                  </span>
                  <button
                    type="button"
                    className="jt-btn jt-btn-default jt-btn-sm"
                    onClick={() => setShowCoreHelper((prev) => !prev)}
                  >
                    {showCoreHelper ? "보조 계산 닫기" : "안쪽 구멍 + 두께로 계산"}
                  </button>
                </label>
                <div className="jt-input-wrap">
                  <input
                    id="core-diameter"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="1"
                    className="jt-input jt-input-num"
                    value={coreDiameter}
                    onChange={(e) => onCoreDiameterChange(e.target.value)}
                    placeholder="예: 82 (종이 심 두께 포함 바깥 지름)"
                  />
                  <span className="jt-input-unit">mm</span>
                </div>

                {/* 지관 규격 프리셋 칩 */}
                <div className="jt-chip-row">
                  {CORE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="jt-chip"
                      aria-pressed={Number(coreDiameter) === preset.value}
                      onClick={() => onCoreDiameterChange(String(preset.value))}
                      title={preset.desc}
                    >
                      {preset.label} ({preset.value}mm)
                    </button>
                  ))}
                </div>

                {/* 지관 내경 + 종이 심 두께 보조 계산기 */}
                {showCoreHelper && (
                  <div
                    style={{
                      marginTop: "8px",
                      padding: "12px",
                      borderRadius: "var(--r-md)",
                      backgroundColor: "var(--color-bg-layout)",
                      border: "1px solid var(--color-border)",
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr auto",
                      gap: "8px",
                      alignItems: "end",
                    }}
                  >
                    <div className="jt-field">
                      <label
                        className="jt-label"
                        style={{ fontSize: "var(--fs-xs)" }}
                      >
                        안쪽 구멍 지름
                      </label>
                      <div className="jt-input-wrap">
                        <input
                          type="number"
                          step="0.1"
                          className="jt-input jt-input-num"
                          value={coreInnerInput}
                          onChange={(e) => setCoreInnerInput(e.target.value)}
                        />
                        <span className="jt-input-unit">mm</span>
                      </div>
                    </div>
                    <div className="jt-field">
                      <label
                        className="jt-label"
                        style={{ fontSize: "var(--fs-xs)" }}
                      >
                        종이 심 한쪽 두께
                      </label>
                      <div className="jt-input-wrap">
                        <input
                          type="number"
                          step="0.1"
                          className="jt-input jt-input-num"
                          value={coreWallInput}
                          onChange={(e) => setCoreWallInput(e.target.value)}
                        />
                        <span className="jt-input-unit">mm</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="jt-btn jt-btn-primary"
                      onClick={handleApplyCoreHelper}
                    >
                      적용
                    </button>
                  </div>
                )}
              </div>

              {/* 제품별 스티커 길이 · 간격 · 열 수 */}
              <div className="jt-field">
                <label htmlFor="label-length" className="jt-label">
                  <span>스티커 1장 길이</span>
                  <span className="jt-label-hint">길이 계산용</span>
                </label>
                <div className="jt-input-wrap">
                  <input
                    id="label-length"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    className="jt-input jt-input-num"
                    value={labelLength}
                    onChange={(e) => onLabelLengthChange(e.target.value)}
                    placeholder="예: 80"
                  />
                  <span className="jt-input-unit">mm</span>
                </div>
              </div>

              <div className="jt-field">
                <label htmlFor="label-gap" className="jt-label">
                  <span>스티커 사이 간격(갭)</span>
                </label>
                <div className="jt-input-wrap">
                  <input
                    id="label-gap"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    className="jt-input jt-input-num"
                    value={labelGap}
                    onChange={(e) => onLabelGapChange(e.target.value)}
                    placeholder="예: 3"
                  />
                  <span className="jt-input-unit">mm</span>
                </div>
              </div>

              <div className="jt-field jt-field-full">
                <label htmlFor="across-count" className="jt-label">
                  <span>한 줄 열 수 (나란히 감긴 개수)</span>
                  <span className="jt-label-hint">보통 1열</span>
                </label>
                <div className="jt-input-wrap">
                  <input
                    id="across-count"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    className="jt-input jt-input-num"
                    value={acrossCount}
                    onChange={(e) => onAcrossCountChange(e.target.value)}
                    placeholder="1"
                  />
                  <span className="jt-input-unit">열</span>
                </div>
              </div>
            </div>

            {isEditingSpec && selectedProduct && (
              <div
                style={{
                  marginTop: "14px",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "8px",
                }}
              >
                <button
                  type="button"
                  className="jt-btn jt-btn-default jt-btn-sm"
                  onClick={handleCancelEditSpec}
                >
                  취소
                </button>
                <button
                  type="button"
                  className="jt-btn jt-btn-primary jt-btn-sm"
                  onClick={handleSaveEditSpec}
                >
                  수정 저장
                </button>
              </div>
            )}

            <hr
              style={{
                border: "none",
                borderTop: "1px solid var(--color-split)",
                margin: "20px 0 0",
              }}
            />
          </div>
        )}

        {/* 현재 남은 롤 측정값 입력 (항상 표시) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "12px",
          }}
        >
          <span className="jt-label" style={{ margin: 0 }}>
            <span>
              현재 남은 롤 측정값<span className="jt-label-req">*</span>
            </span>
          </span>

          <div className="jt-segmented" role="group" aria-label="측정 방식 선택">
            <button
              type="button"
              className="jt-seg-item"
              aria-pressed={measureMode === "outerDiameter"}
              onClick={() => onMeasureModeChange("outerDiameter")}
            >
              바깥 지름 재기
            </button>
            <button
              type="button"
              className="jt-seg-item"
              aria-pressed={measureMode === "wrapThickness"}
              onClick={() => onMeasureModeChange("wrapThickness")}
            >
              감긴 두께 재기
            </button>
          </div>
        </div>

        <div className="jt-field">
          <div className="jt-input-wrap">
            <input
              id="measured-value"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              max={maxMeasuredMm}
              className="jt-input jt-input-num"
              style={{ fontSize: "var(--fs-lg)", fontWeight: 700, minHeight: "48px" }}
              value={measuredValue}
              onChange={(e) => handleMeasuredValueInput(e.target.value)}
              placeholder={
                measureMode === "outerDiameter"
                  ? "남은 롤의 전체 바깥 지름을 입력하세요 (예: 145)"
                  : "종이 심 끝부터 스티커 끝까지 한쪽 두께를 입력하세요 (예: 31.5)"
              }
            />
            <span className="jt-input-unit">mm</span>
          </div>
          <span className="jt-label-hint">
            {measureMode === "outerDiameter"
              ? `롤 전체의 바깥쪽 끝에서 반대쪽 끝까지 지름을 잰 값입니다.${
                  maxMeasuredMm !== undefined ? ` (최대 ${maxMeasuredMm}mm)` : ""
                }`
              : `가운데 종이 심을 빼고, 한쪽 면에 감겨 있는 스티커 층의 두께만 잰 값입니다.${
                  maxMeasuredMm !== undefined ? ` (최대 ${maxMeasuredMm}mm)` : ""
                }`}
          </span>
        </div>

        {/* 빠른 지름 조절 도우미 (자가 애매할 때 미세 조정) */}
        {measureMode === "outerDiameter" && (
          <div className="jt-chip-row" style={{ marginTop: "10px" }}>
            {[-10, -5, -1, 1, 5, 10].map((delta) => (
              <button
                key={delta}
                type="button"
                className="jt-chip jt-num"
                onClick={() => {
                  const base = Number(measuredValue) || 0;
                  let next = Math.max(0, Math.round((base + delta) * 10) / 10);
                  if (maxMeasuredMm !== undefined) {
                    next = Math.min(maxMeasuredMm, next);
                  }
                  onMeasuredValueChange(String(next));
                }}
              >
                {delta > 0 ? `+${delta}mm` : `${delta}mm`}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 우측: 실시간 단면 시각화 및 계산 결과 */}
      <section
        style={{ display: "flex", flexDirection: "column", gap: "20px" }}
        aria-label="잔량 계산 결과"
      >
        <div className="jt-card">
          <div className="jt-card-header">
            <div>
              <h2 className="jt-card-title">2. 예상 남은 수량 결과</h2>
              <p className="jt-card-desc">
                가운데 빈 공간 넓이를 제외한 도넛 단면적 비례 계산
              </p>
            </div>

            {/* 끝자리 처리 선택 */}
            <div className="jt-segmented" role="group" aria-label="끝자리 처리">
              {(
                [
                  { id: "floor", label: "버림" },
                  { id: "round", label: "반올림" },
                  { id: "ceil", label: "올림" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="jt-seg-item"
                  aria-pressed={roundingMode === opt.id}
                  onClick={() => onRoundingModeChange(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {!result.isValid ? (
            <div className="jt-alert jt-alert-error" role="alert">
              {result.errorMessage}
            </div>
          ) : (
            <>
              {result.warningMessage && (
                <div
                  className="jt-alert jt-alert-warning"
                  style={{ marginBottom: "16px" }}
                  role="status"
                >
                  {result.warningMessage}
                </div>
              )}

              {/* 핵심 KPI 박스 */}
              <div className="jt-kpi-hero">
                <div className="jt-kpi-label">예상 남은 스티커 수량</div>
                <div className="jt-kpi-value-row">
                  <span className="jt-kpi-value">
                    {formatNumber(result.remainingQuantity)}
                  </span>
                  <span className="jt-kpi-unit">장</span>
                  <span
                    className="jt-tag jt-tag-accent jt-num"
                    style={{ marginLeft: "auto" }}
                  >
                    잔여율 {formatNumber(result.remainingPercent, 1)}%
                  </span>
                </div>

                <div className="jt-progress-track" aria-hidden="true">
                  <div
                    className="jt-progress-fill"
                    style={{
                      width: `${Math.min(100, Math.max(0, result.remainingPercent))}%`,
                    }}
                  />
                </div>

                <div
                  style={{
                    marginTop: "10px",
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "var(--fs-xs)",
                    color: "var(--color-text-secondary)",
                  }}
                >
                  <span className="jt-num">
                    소수점 계산값: {formatNumber(result.exactRemainingQuantity, 1)}장
                  </span>
                  <span className="jt-num">
                    사용 추정: {formatNumber(result.usedQuantity)}장
                  </span>
                </div>
              </div>

              {/* 세부 지표 4종 */}
              <div className="jt-stat-grid" style={{ marginTop: "16px" }}>
                <div className="jt-stat-box">
                  <div className="jt-stat-label">남은 예상 길이</div>
                  <div className="jt-stat-val">
                    {result.remainingLengthM > 0
                      ? `${formatNumber(result.remainingLengthM, 1)} m`
                      : "피치 미입력"}
                  </div>
                </div>

                <div className="jt-stat-box">
                  <div className="jt-stat-label">역산된 1겹 두께 (참고)</div>
                  <div className="jt-stat-val">
                    {result.derivedThicknessUm !== null
                      ? `${formatNumber(result.derivedThicknessUm, 1)} µm`
                      : "-"}
                  </div>
                </div>

                <div className="jt-stat-box">
                  <div className="jt-stat-label">남은 도넛 단면적</div>
                  <div className="jt-stat-val">
                    {formatNumber(result.currentStickerAreaMm2, 0)} mm²
                  </div>
                </div>

                <div className="jt-stat-box">
                  <div className="jt-stat-label">현재 감긴 두께 (한쪽)</div>
                  <div className="jt-stat-val">
                    {formatNumber(result.currentWrapThicknessMm, 1)} mm
                  </div>
                </div>
              </div>

              {/* 단순 지름 계산 대비 오차 비교 안내 */}
              <div
                className="jt-alert jt-alert-info"
                style={{ marginTop: "16px", fontSize: "var(--fs-xs)" }}
              >
                <strong>빈 공간 반영 효과:</strong> 가운데 구멍을 무시하고 단순 지름 비율(
                <span className="jt-num">
                  {formatNumber(result.naiveDiameterRatioPercent, 1)}%
                </span>
                )로만 계산하면{" "}
                <strong className="jt-num">
                  {formatNumber(result.naiveDiameterQuantity)}장
                </strong>
                으로 잘못 예측되어, 실제보다{" "}
                <strong className="jt-num">
                  {result.naiveDifferenceQty >= 0 ? "+" : ""}
                  {formatNumber(result.naiveDifferenceQty)}장
                </strong>{" "}
                차이가 납니다.
              </div>
            </>
          )}

          {/* 실시간 도넛 단면 시각화 */}
          <div style={{ marginTop: "16px" }}>
            <RollCrossSection
              newRollDiameterMm={Number(newRollDiameter) || 0}
              coreOuterDiameterMm={Number(coreDiameter) || 0}
              currentOuterDiameterMm={result.currentOuterDiameterMm}
              remainingPercent={result.remainingPercent}
              isValid={result.isValid}
              highlightedPart={highlightedPart}
            />
          </div>

          {/* 측정 이력 저장 바 */}
          <div
            style={{
              marginTop: "16px",
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <input
              type="text"
              className="jt-input"
              style={{ flex: "1 1 200px" }}
              value={recordMemo}
              onChange={(e) => setRecordMemo(e.target.value)}
              placeholder="측정 메모 (예: 2호기 작업 후 잔량)"
            />
            <button
              type="button"
              className="jt-btn jt-btn-primary"
              disabled={!result.isValid}
              onClick={handleSaveHistory}
            >
              측정 이력에 저장
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
