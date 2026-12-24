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
import { RollCrossSection, type RollHighlightPart } from "./RollCrossSection";

interface CalculatorPanelProps {
  /** 등록된 제품 목록 */
  products: StickerProduct[];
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
  /** 제품 관리 탭으로 이동 (현재 입력값 기반 제품 등록 등) */
  onGoProducts: () => void;
}

/**
 * 잔량 계산기 메인 화면 (components/CalculatorPanel.tsx)
 *
 * - 방법 A: 새 롤 기준에서 가운데 빈 공간(지관)을 제외한 도넛 단면적 비례로 계산합니다.
 * - 제품별 스티커 길이(피치)와 열 수를 반영해 남은 총 길이(m)와 참고용 1겹 두께(µm)도 함께 보여줍니다.
 */
export function CalculatorPanel({
  products,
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
  onGoProducts,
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

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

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
    if (Number.isFinite(inner) && Number.isFinite(wall) && inner > 0 && wall >= 0) {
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

  return (
    <div className="jt-calc-grid">
      {/* 좌측: 제품 선택 및 측정값 입력 영역 */}
      <section className="jt-card" aria-label="롤 규격 및 측정값 입력">
        <div className="jt-card-header">
          <div>
            <h2 className="jt-card-title">1. 제품 기준 및 측정값 입력</h2>
            <p className="jt-card-desc">
              제품을 선택하면 등록된 새 롤 규격(길이·지관·수량)이 자동으로 채워집니다.
            </p>
          </div>
          <button
            type="button"
            className="jt-btn jt-btn-default jt-btn-sm"
            onClick={onGoProducts}
          >
            제품 목록 편집
          </button>
        </div>

        {/* 제품 선택 드롭다운 */}
        <div className="jt-field" style={{ marginBottom: "20px" }}>
          <label htmlFor="product-select" className="jt-label">
            <span>등록된 제품 불러오기</span>
            <span className="jt-label-hint">
              {products.length}개 등록됨
            </span>
          </label>
          <select
            id="product-select"
            className="jt-select"
            value={selectedProductId}
            onChange={(e) => onSelectProduct(e.target.value)}
          >
            <option value="">직접 입력 (제품 선택 안 함)</option>
            {products.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.code ? `[${prod.code}] ` : ""}
                {prod.name} (새 롤 {prod.newRollDiameterMm}mm / {formatNumber(prod.newRollQuantity)}장)
              </option>
            ))}
          </select>
        </div>

        {/* 선택된 제품 스펙 요약 배지 */}
        {selectedProduct && (
          <div
            className="jt-alert jt-alert-info"
            style={{
              marginBottom: "20px",
              display: "flex",
              flexWrap: "wrap",
              gap: "8px 16px",
              alignItems: "center",
            }}
          >
            <strong>{selectedProduct.name}</strong>
            <span className="jt-num" style={{ fontSize: "var(--fs-xs)" }}>
              스티커 길이 {selectedProduct.labelLengthMm}mm + 간격{" "}
              {selectedProduct.labelGapMm}mm = 피치{" "}
              {selectedProduct.labelLengthMm + selectedProduct.labelGapMm}mm
            </span>
            {selectedProduct.acrossCount > 1 && (
              <span className="jt-tag jt-tag-accent">
                {selectedProduct.acrossCount}열
              </span>
            )}
            {selectedProduct.noteThicknessUm ? (
              <span className="jt-tag">
                메모 두께 {selectedProduct.noteThicknessUm}µm
              </span>
            ) : null}
          </div>
        )}

        {/* 새 롤 & 가운데 빈 공간(지관) 기준값 */}
        <div className="jt-form-grid">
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
                가운데 빈 공간(지관) 바깥 지름<span className="jt-label-req">*</span>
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
                  <label className="jt-label" style={{ fontSize: "var(--fs-xs)" }}>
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
                  <label className="jt-label" style={{ fontSize: "var(--fs-xs)" }}>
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

        <hr
          style={{
            border: "none",
            borderTop: "1px solid var(--color-split)",
            margin: "24px 0",
          }}
        />

        {/* 현재 남은 롤 측정값 입력 */}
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
                  <span className="jt-tag jt-tag-accent jt-num" style={{ marginLeft: "auto" }}>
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
