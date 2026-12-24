"use client";

import React from "react";
import { formatNumber } from "@/lib/rollMath";

export type RollHighlightPart = "none" | "newOuter" | "coreOuter";

interface RollCrossSectionProps {
  /** 새 롤 바깥 지름 (mm) */
  newRollDiameterMm: number;
  /** 가운데 빈 공간(지관) 바깥 지름 (mm) */
  coreOuterDiameterMm: number;
  /** 현재 남은 롤 바깥 지름 (mm) */
  currentOuterDiameterMm: number;
  /** 남은 비율 (%) */
  remainingPercent: number;
  /** 계산 유효 여부 */
  isValid: boolean;
  /** 입력칸에 마우스/포커스를 올렸을 때 강조할 부위 */
  highlightedPart?: RollHighlightPart;
}

/**
 * 롤 스티커 단면 SVG 시각화 컴포넌트 (components/RollCrossSection.tsx)
 *
 * - 바깥 점선 원: 새 롤이었을 때의 원래 크기
 * - 파란색 도넛(원환): 현재 실제로 남아 있는 스티커 영역
 * - 가운데 흰색(빈 공간) 원: 스티커가 감겨 있지 않은 지관(종이 심) 구멍
 * - 마우스를 입력칸에 올리면 해당 지름 부위에 화살표 치수선과 강조 테두리를 표시합니다.
 */
export function RollCrossSection({
  newRollDiameterMm,
  coreOuterDiameterMm,
  currentOuterDiameterMm,
  remainingPercent,
  isValid,
  highlightedPart = "none",
}: RollCrossSectionProps) {
  const size = 240;
  const center = size / 2;
  const maxVisualRadius = 96;

  // 새 롤 또는 현재 롤 중 큰 쪽을 기준으로 그림 비율을 맞춤
  const referenceMaxDiameter = Math.max(
    newRollDiameterMm || 0,
    currentOuterDiameterMm || 0,
    coreOuterDiameterMm || 0,
    1
  );

  const toRadius = (diameterMm: number) => {
    if (!Number.isFinite(diameterMm) || diameterMm <= 0) return 0;
    return Math.min(
      maxVisualRadius,
      Math.max(4, (diameterMm / referenceMaxDiameter) * maxVisualRadius)
    );
  };

  const rNew = toRadius(newRollDiameterMm);
  const rCore = toRadius(coreOuterDiameterMm);
  const rCur = isValid ? toRadius(currentOuterDiameterMm) : rCore;

  // 도넛 모양(바깥 원에서 안쪽 지관 구멍을 파낸 SVG 경로)
  const makeDonutPath = (outerR: number, innerR: number) => {
    if (outerR <= innerR || outerR <= 0) return "";
    const safeInner = Math.max(0, innerR);
    return [
      `M ${center} ${center - outerR}`,
      `A ${outerR} ${outerR} 0 1 0 ${center} ${center + outerR}`,
      `A ${outerR} ${outerR} 0 1 0 ${center} ${center - outerR}`,
      `Z`,
      safeInner > 0
        ? [
            `M ${center} ${center - safeInner}`,
            `A ${safeInner} ${safeInner} 0 1 1 ${center} ${center + safeInner}`,
            `A ${safeInner} ${safeInner} 0 1 1 ${center} ${center - safeInner}`,
            `Z`,
          ].join(" ")
        : "",
    ].join(" ");
  };

  const currentDonutPath = makeDonutPath(rCur, rCore);
  const isNewHighlighted = highlightedPart === "newOuter";
  const isCoreHighlighted = highlightedPart === "coreOuter";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "12px",
        padding: "16px",
        borderRadius: "var(--r-md)",
        backgroundColor: "var(--color-bg-layout)",
        border: "1px solid var(--color-border)",
      }}
    >
      {/* 호버/포커스 안내 배지 */}
      {highlightedPart !== "none" && (
        <div
          className="jt-tag"
          style={{
            backgroundColor: isNewHighlighted
              ? "var(--color-accent-bg)"
              : "var(--color-error-bg)",
            borderColor: isNewHighlighted
              ? "var(--color-accent-border)"
              : "var(--color-error-border)",
            color: isNewHighlighted
              ? "var(--color-text-selected)"
              : "var(--color-error-text)",
          }}
        >
          {isNewHighlighted
            ? `새 롤 바깥 지름 표시 중 (${newRollDiameterMm > 0 ? `${newRollDiameterMm}mm` : "-"})`
            : `가운데 지관 바깥 지름 표시 중 (${coreOuterDiameterMm > 0 ? `${coreOuterDiameterMm}mm` : "-"})`}
        </div>
      )}

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="롤 스티커 단면도: 새 롤 기준 크기, 남은 스티커 도넛 영역, 가운데 지관 빈 공간"
        style={{ maxWidth: "100%", height: "auto" }}
      >
        <defs>
          {/* 지름 화살표 끝 모양 */}
          <marker
            id="jt-arrow-blue"
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-accent)" />
          </marker>
          <marker
            id="jt-arrow-red"
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-error)" />
          </marker>
        </defs>

        {/* 1) 새 롤 원래 크기 영역 (점선 원 / 호버 시 파란 실선 강조) */}
        {rNew > 0 && (
          <>
            {isNewHighlighted && (
              <circle
                cx={center}
                cy={center}
                r={rNew}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="7"
                strokeOpacity="0.18"
              />
            )}
            <circle
              cx={center}
              cy={center}
              r={rNew}
              fill="none"
              stroke={
                isNewHighlighted
                  ? "var(--color-accent)"
                  : "var(--color-border-strong)"
              }
              strokeWidth={isNewHighlighted ? "2.5" : "1.5"}
              strokeDasharray={isNewHighlighted ? undefined : "5 4"}
            />
          </>
        )}

        {/* 2) 현재 남은 스티커 영역 (파란색 도넛, evenodd 규칙으로 가운데 구멍 뚫기) */}
        {currentDonutPath && (
          <path
            d={currentDonutPath}
            fill="var(--color-accent)"
            fillOpacity={highlightedPart === "none" ? "0.22" : "0.12"}
            stroke="var(--color-accent)"
            strokeWidth="2"
            fillRule="evenodd"
          />
        )}

        {/* 3) 가운데 빈 공간 (지관 / 종이 심) */}
        {rCore > 0 && (
          <>
            {isCoreHighlighted && (
              <circle
                cx={center}
                cy={center}
                r={rCore}
                fill="none"
                stroke="var(--color-error)"
                strokeWidth="7"
                strokeOpacity="0.2"
              />
            )}
            <circle
              cx={center}
              cy={center}
              r={rCore}
              fill={
                isCoreHighlighted
                  ? "var(--color-error-bg)"
                  : "var(--color-bg-container)"
              }
              stroke={
                isCoreHighlighted
                  ? "var(--color-error)"
                  : "var(--color-text-secondary)"
              }
              strokeWidth={isCoreHighlighted ? "2.5" : "2"}
            />
            {/* 안쪽 빈 구멍임을 직관적으로 보여주는 빗금 느낌 십자선 */}
            <line
              x1={center - rCore * 0.45}
              y1={center}
              x2={center + rCore * 0.45}
              y2={center}
              stroke="var(--color-border-strong)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <line
              x1={center}
              y1={center - rCore * 0.45}
              x2={center}
              y2={center + rCore * 0.45}
              stroke="var(--color-border-strong)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          </>
        )}

        {/* 가운데 텍스트: 지관 지름 및 잔여 % */}
        <text
          x={center}
          y={center - 4}
          textAnchor="middle"
          fill="var(--color-text)"
          fontSize="13"
          fontWeight="700"
          className="jt-num"
        >
          {isValid ? `${formatNumber(remainingPercent, 1)}%` : "--%"}
        </text>
        <text
          x={center}
          y={center + 13}
          textAnchor="middle"
          fill={
            isCoreHighlighted
              ? "var(--color-error-text)"
              : "var(--color-text-secondary)"
          }
          fontSize="10"
          fontWeight={isCoreHighlighted ? "700" : "400"}
        >
          빈 공간 {coreOuterDiameterMm > 0 ? `${coreOuterDiameterMm}mm` : "-"}
        </text>

        {/* 4) 호버 시 지름 화살표 치수선 (어디서 어디까지 재는지 표시) */}
        {isNewHighlighted && rNew > 0 && (
          <g>
            {/* 위쪽 지름 연장선 */}
            <line
              x1={center - rNew}
              y1={center}
              x2={center - rNew}
              y2={14}
              stroke="var(--color-accent)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <line
              x1={center + rNew}
              y1={center}
              x2={center + rNew}
              y2={14}
              stroke="var(--color-accent)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            {/* 가로 화살표 */}
            <line
              x1={center - rNew + 4}
              y1={18}
              x2={center + rNew - 4}
              y2={18}
              stroke="var(--color-accent)"
              strokeWidth="2"
              markerStart="url(#jt-arrow-blue)"
              markerEnd="url(#jt-arrow-blue)"
            />
          </g>
        )}

        {isCoreHighlighted && rCore > 0 && (
          <g>
            {/* 아래쪽 지관 지름 연장선 */}
            <line
              x1={center - rCore}
              y1={center}
              x2={center - rCore}
              y2={size - 14}
              stroke="var(--color-error)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <line
              x1={center + rCore}
              y1={center}
              x2={center + rCore}
              y2={size - 14}
              stroke="var(--color-error)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            {/* 가로 화살표 */}
            <line
              x1={center - rCore + 4}
              y1={size - 18}
              x2={center + rCore - 4}
              y2={size - 18}
              stroke="var(--color-error)"
              strokeWidth="2"
              markerStart="url(#jt-arrow-red)"
              markerEnd="url(#jt-arrow-red)"
            />
          </g>
        )}
      </svg>

      {/* 범례 */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "12px",
          fontSize: "var(--fs-xs)",
          color: "var(--color-text-secondary)",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            color: isNewHighlighted ? "var(--color-accent)" : undefined,
            fontWeight: isNewHighlighted ? 700 : 400,
          }}
        >
          <span
            style={{
              width: "12px",
              height: "12px",
              borderRadius: "999px",
              border: isNewHighlighted
                ? "2px solid var(--color-accent)"
                : "1.5px dashed var(--color-border-strong)",
              display: "inline-block",
            }}
          />
          새 롤 ({newRollDiameterMm > 0 ? `${newRollDiameterMm}mm` : "-"})
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              width: "12px",
              height: "12px",
              borderRadius: "999px",
              backgroundColor: "var(--color-accent-bg)",
              border: "1.5px solid var(--color-accent)",
              display: "inline-block",
            }}
          />
          남은 스티커 ({isValid ? `${formatNumber(currentOuterDiameterMm, 1)}mm` : "-"})
        </span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            color: isCoreHighlighted ? "var(--color-error-text)" : undefined,
            fontWeight: isCoreHighlighted ? 700 : 400,
          }}
        >
          <span
            style={{
              width: "12px",
              height: "12px",
              borderRadius: "999px",
              backgroundColor: isCoreHighlighted
                ? "var(--color-error-bg)"
                : "var(--color-bg-container)",
              border: isCoreHighlighted
                ? "2px solid var(--color-error)"
                : "1.5px solid var(--color-text-secondary)",
              display: "inline-block",
            }}
          />
          가운데 빈 공간
        </span>
      </div>
    </div>
  );
}
