"use client";

import React, { useState } from "react";
import { formatNumber } from "@/lib/rollMath";
import type { MeasurementRecord } from "@/lib/types";

interface HistoryPanelProps {
  /** 저장된 측정 이력 목록 */
  records: MeasurementRecord[];
  /** 측정 이력 갱신 콜백 */
  onChangeRecords: (nextRecords: MeasurementRecord[]) => void;
  /** 사용자에게 짧은 알림 띄우기 */
  onNotify: (message: string) => void;
}

/**
 * 측정 이력 관리 화면 (components/HistoryPanel.tsx)
 *
 * - 계산기에서 저장한 잔량 측정 이력을 날짜순으로 보여줍니다.
 */
export function HistoryPanel({
  records,
  onChangeRecords,
  onNotify,
}: HistoryPanelProps) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const handleDeleteRecord = (id: string) => {
    onChangeRecords(records.filter((r) => r.id !== id));
    onNotify("선택한 측정 이력을 삭제했습니다.");
  };

  const handleClearAll = () => {
    onChangeRecords([]);
    setConfirmClearAll(false);
    onNotify("모든 측정 이력을 비웠습니다.");
  };

  return (
    <section className="jt-card" aria-label="측정 이력 목록">
        <div className="jt-card-header">
          <div>
            <h2 className="jt-card-title">잔량 측정 이력</h2>
            <p className="jt-card-desc">
              저장된 측정 기록은 총 <strong className="jt-num">{records.length}</strong>건입니다.
            </p>
          </div>

          {records.length > 0 && (
            <div style={{ display: "flex", gap: "6px" }}>
              {confirmClearAll ? (
                <>
                  <button
                    type="button"
                    className="jt-btn jt-btn-danger jt-btn-sm"
                    onClick={handleClearAll}
                  >
                    전체 삭제 확인
                  </button>
                  <button
                    type="button"
                    className="jt-btn jt-btn-default jt-btn-sm"
                    onClick={() => setConfirmClearAll(false)}
                  >
                    취소
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="jt-btn jt-btn-default jt-btn-sm"
                  onClick={() => setConfirmClearAll(true)}
                >
                  이력 전체 비우기
                </button>
              )}
            </div>
          )}
        </div>

        {records.length === 0 ? (
          <div className="jt-empty">
            <p style={{ margin: 0 }}>
              아직 저장된 측정 이력이 없습니다. 계산기 화면에서 측정 후{" "}
              <strong>“측정 이력에 저장”</strong>을 눌러보세요.
            </p>
          </div>
        ) : (
          <div className="jt-table-wrap">
            <table className="jt-table">
              <thead>
                <tr>
                  <th>측정 일시</th>
                  <th>제품명</th>
                  <th className="jt-th-num">측정값</th>
                  <th className="jt-th-num">새 롤 / 지관</th>
                  <th className="jt-th-num">남은 수량</th>
                  <th className="jt-th-num">잔여율</th>
                  <th className="jt-th-num">남은 길이</th>
                  <th>메모</th>
                  <th>삭제</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: "var(--fs-xs)" }}>
                      {new Date(rec.measuredAt).toLocaleString("ko-KR")}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{rec.productName}</div>
                      {rec.productCode && (
                        <div
                          className="jt-num"
                          style={{
                            fontSize: "var(--fs-xs)",
                            color: "var(--color-text-secondary)",
                          }}
                        >
                          {rec.productCode}
                        </div>
                      )}
                    </td>
                    <td className="jt-td-num">
                      <div>{formatNumber(rec.currentOuterDiameterMm, 1)} mm</div>
                      <div
                        style={{
                          fontSize: "var(--fs-xs)",
                          color: "var(--color-text-secondary)",
                        }}
                      >
                        {rec.measureMode === "outerDiameter"
                          ? "바깥 지름"
                          : `두께 ${formatNumber(rec.measuredValueMm, 1)}mm`}
                      </div>
                    </td>
                    <td className="jt-td-num">
                      {rec.newRollDiameterMm} / {rec.coreOuterDiameterMm} mm
                    </td>
                    <td className="jt-td-num">
                      <strong>{formatNumber(rec.remainingQuantity)} 장</strong>
                    </td>
                    <td className="jt-td-num">
                      {formatNumber(rec.remainingPercent, 1)}%
                    </td>
                    <td className="jt-td-num">
                      {rec.remainingLengthM > 0
                        ? `${formatNumber(rec.remainingLengthM, 1)} m`
                        : "-"}
                    </td>
                    <td
                      style={{
                        maxWidth: "200px",
                        fontSize: "var(--fs-xs)",
                        color: "var(--color-text-secondary)",
                      }}
                    >
                      {rec.memo || "-"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="jt-btn jt-btn-default jt-btn-sm"
                        onClick={() => handleDeleteRecord(rec.id)}
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
  );
}
