"use client";

import React, { useRef, useState } from "react";
import { formatNumber } from "@/lib/rollMath";
import {
  downloadBackupJson,
  downloadRecordsCsv,
  parseBackupJson,
} from "@/lib/storage";
import type { MeasurementRecord, StickerProduct } from "@/lib/types";

interface HistoryPanelProps {
  /** 저장된 측정 이력 목록 */
  records: MeasurementRecord[];
  /** 등록된 제품 목록 (JSON 백업 시 함께 저장) */
  products: StickerProduct[];
  /** 측정 이력 갱신 콜백 */
  onChangeRecords: (nextRecords: MeasurementRecord[]) => void;
  /** JSON 백업 복원 시 제품+이력을 한 번에 덮어쓰는 콜백 */
  onRestoreBackup: (
    products: StickerProduct[],
    records: MeasurementRecord[]
  ) => void;
  /** 사용자에게 짧은 알림 띄우기 */
  onNotify: (message: string) => void;
}

/**
 * 측정 이력 및 백업 관리 화면 (components/HistoryPanel.tsx)
 *
 * - 계산기에서 저장한 잔량 측정 이력을 날짜순으로 보여줍니다.
 * - 엑셀에서 바로 열 수 있는 CSV 다운로드와, 전체 데이터 JSON 백업/복원을 제공합니다.
 */
export function HistoryPanel({
  records,
  products,
  onChangeRecords,
  onRestoreBackup,
  onNotify,
}: HistoryPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [restoreError, setRestoreError] = useState("");

  const handleDeleteRecord = (id: string) => {
    onChangeRecords(records.filter((r) => r.id !== id));
    onNotify("선택한 측정 이력을 삭제했습니다.");
  };

  const handleClearAll = () => {
    onChangeRecords([]);
    setConfirmClearAll(false);
    onNotify("모든 측정 이력을 비웠습니다.");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError("");
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.ok) {
        setRestoreError(parsed.error);
        return;
      }
      onRestoreBackup(parsed.products, parsed.records);
      onNotify(
        `백업 복원 완료: 제품 ${parsed.products.length}개, 이력 ${parsed.records.length}건`
      );
    } catch {
      setRestoreError("백업 파일을 읽는 중 문제가 발생했습니다.");
    } finally {
      // 같은 파일을 다시 선택할 수 있도록 입력값 초기화
      e.target.value = "";
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* 상단 데이터 백업/내보내기 카드 */}
      <section className="jt-card" aria-label="데이터 내보내기 및 백업">
        <div className="jt-card-header" style={{ marginBottom: "12px" }}>
          <div>
            <h2 className="jt-card-title">데이터 내보내기 · 백업</h2>
            <p className="jt-card-desc">
              현재 데이터는 이 브라우저에 자동 저장됩니다. PC를 옮기거나 안전하게 보관하려면 백업 파일로 내려받으세요.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="jt-btn jt-btn-primary"
            disabled={records.length === 0}
            onClick={() => downloadRecordsCsv(records)}
          >
            엑셀(CSV) 다운로드
          </button>

          <button
            type="button"
            className="jt-btn jt-btn-default"
            onClick={() => downloadBackupJson(products, records)}
          >
            전체 백업(JSON) 저장
          </button>

          <button
            type="button"
            className="jt-btn jt-btn-accent"
            onClick={() => fileInputRef.current?.click()}
          >
            백업 파일(JSON) 불러오기
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
        </div>

        {restoreError && (
          <div
            className="jt-alert jt-alert-error"
            style={{ marginTop: "12px" }}
            role="alert"
          >
            {restoreError}
          </div>
        )}
      </section>

      {/* 측정 이력 목록 카드 */}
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
    </div>
  );
}
