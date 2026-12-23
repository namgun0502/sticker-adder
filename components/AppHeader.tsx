"use client";

import React from "react";

export type AppTab = "calculator" | "products" | "history";
export type DbSyncStatus = "checking" | "connected" | "local";

interface AppHeaderProps {
  /** 현재 선택된 탭 */
  activeTab: AppTab;
  /** 탭을 변경할 때 호출되는 함수 */
  onTabChange: (tab: AppTab) => void;
  /** 등록된 제품 개수 (배지 표시용) */
  productCount: number;
  /** 저장된 측정 이력 개수 (배지 표시용) */
  recordCount: number;
  /** Supabase 데이터베이스 연결 상태 */
  dbStatus: DbSyncStatus;
  /** 연결 실패 시 상세 안내 */
  dbErrorDetail?: string;
  /** 수동 새로고침 버튼 클릭 시 실행 */
  onRefreshDb?: () => void;
}

/**
 * 제니트리 상단 헤더 및 탭 네비게이션 (components/AppHeader.tsx)
 * - 생산·물류 도메인 식별 색(Indigo #5B5FB8) 배지를 사용합니다.
 */
export function AppHeader({
  activeTab,
  onTabChange,
  productCount,
  recordCount,
  dbStatus,
  dbErrorDetail,
  onRefreshDb,
}: AppHeaderProps) {
  return (
    <>
      <header className="jt-header">
        <div className="jt-header-inner">
          <div className="jt-brand-group">
            <img
              src="/brand/logo-h.svg"
              alt="Janytree"
              className="jt-logo-light"
            />
            <span className="jt-header-divider" aria-hidden="true" />
            <div className="jt-app-badge">
              <span className="jt-app-dot" aria-hidden="true" />
              <div>
                <h1 className="jt-app-title">잔량 롤 스티커 계산기</h1>
                <div className="jt-app-sub">
                  가운데 빈 공간(지관) 제외 도넛 단면적 계산
                </div>
              </div>
            </div>
          </div>

          <div className="jt-header-actions">
            {/* Supabase DB 연결 상태 배지 */}
            <span
              className={`jt-tag ${
                dbStatus === "connected" ? "jt-tag-science" : ""
              }`}
              title={
                dbStatus === "connected"
                  ? "Supabase 클라우드 DB와 실시간 동기화 중입니다."
                  : dbStatus === "checking"
                    ? "Supabase DB 연결을 확인하는 중입니다."
                    : dbErrorDetail || "현재 이 브라우저에만 저장 중입니다."
              }
            >
              {dbStatus === "connected"
                ? "DB 연결됨"
                : dbStatus === "checking"
                  ? "DB 확인 중..."
                  : "로컬 저장 모드"}
            </span>

            {onRefreshDb && (
              <button
                type="button"
                className="jt-btn jt-btn-default jt-btn-sm"
                onClick={onRefreshDb}
                title="클라우드 DB에서 최신 목록 다시 불러오기"
              >
                동기화
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="jt-tabs-bar" aria-label="주요 메뉴">
        <div className="jt-tabs-inner" role="tablist">
          <button
            type="button"
            role="tab"
            className="jt-tab-btn"
            aria-selected={activeTab === "calculator"}
            onClick={() => onTabChange("calculator")}
          >
            잔량 계산기
          </button>

          <button
            type="button"
            role="tab"
            className="jt-tab-btn"
            aria-selected={activeTab === "products"}
            onClick={() => onTabChange("products")}
          >
            제품 관리
            <span className="jt-tab-count">{productCount}</span>
          </button>

          <button
            type="button"
            role="tab"
            className="jt-tab-btn"
            aria-selected={activeTab === "history"}
            onClick={() => onTabChange("history")}
          >
            측정 이력 · 백업
            <span className="jt-tab-count">{recordCount}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
