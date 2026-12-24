"use client";

import React, { useMemo, useState } from "react";
import {
  CORE_PRESETS,
  calculateAnnulusAreaMm2,
  deriveThicknessUm,
  formatNumber,
} from "@/lib/rollMath";
import { createId } from "@/lib/storage";
import type { StickerProduct } from "@/lib/types";

interface ProductSidebarProps {
  /** 등록된 전체 제품 목록 */
  products: StickerProduct[];
  /** 현재 선택된 제품 ID (직접 입력 시 "") */
  selectedProductId: string;
  /** 제품 선택(클릭) 핸들러 */
  onSelectProduct: (productId: string) => void;
  /** 제품 목록에서 '수정' 버튼 클릭 시 가운데 패널을 수정 모드로 여는 핸들러 */
  onEditProduct: (productId: string) => void;
  /** 제품 목록 변경(추가/복제/삭제) 콜백 */
  onChangeProducts: (nextProducts: StickerProduct[]) => void;
  /** 안내 토스트 출력 */
  onNotify: (message: string) => void;
}

interface NewProductFormState {
  name: string;
  code: string;
  newRollDiameterMm: string;
  coreOuterDiameterMm: string;
  newRollQuantity: string;
  labelLengthMm: string;
  labelGapMm: string;
  acrossCount: string;
  memo: string;
}

const EMPTY_NEW_FORM: NewProductFormState = {
  name: "",
  code: "",
  newRollDiameterMm: "210",
  coreOuterDiameterMm: "82",
  newRollQuantity: "1000",
  labelLengthMm: "80",
  labelGapMm: "3",
  acrossCount: "1",
  memo: "",
};

/**
 * 계산기 좌측 제품 목록 사이드바 (components/ProductSidebar.tsx)
 *
 * - 기존 '제품 관리' 탭을 계산기 왼쪽으로 간소화·통합했습니다.
 * - 제품을 클릭하면 즉시 측정 모드로 전환되고, 수정/복제/삭제를 바로 할 수 있습니다.
 */
export function ProductSidebar({
  products,
  selectedProductId,
  onSelectProduct,
  onEditProduct,
  onChangeProducts,
  onNotify,
}: ProductSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState<"all" | "name" | "code">(
    "all"
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState<NewProductFormState>(EMPTY_NEW_FORM);
  const [formError, setFormError] = useState("");

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      if (searchFilter === "name") {
        return p.name.toLowerCase().includes(q);
      }
      if (searchFilter === "code") {
        return p.code.toLowerCase().includes(q);
      }
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.memo.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, searchFilter]);

  // 새 제품 등록 모달 실시간 미리보기
  const preview = useMemo(() => {
    const dNew = Number(form.newRollDiameterMm);
    const dCore = Number(form.coreOuterDiameterMm);
    const qty = Number(form.newRollQuantity);
    const len = Number(form.labelLengthMm) || 0;
    const gap = Number(form.labelGapMm) || 0;
    const across = Number(form.acrossCount) || 1;
    return {
      areaMm2: dNew > dCore && dCore > 0 ? calculateAnnulusAreaMm2(dNew, dCore) : 0,
      derivedUm: deriveThicknessUm({
        newRollDiameterMm: dNew,
        coreOuterDiameterMm: dCore,
        newRollQuantity: qty,
        labelLengthMm: len,
        labelGapMm: gap,
        acrossCount: across,
      }),
    };
  }, [form]);

  const handleDuplicate = (product: StickerProduct) => {
    const existingNames = new Set(
      products.map((p) => p.name.trim().toLowerCase())
    );
    let copyName = `${product.name.trim()} (복사본)`;
    let idx = 2;
    while (existingNames.has(copyName.toLowerCase())) {
      copyName = `${product.name.trim()} (복사본 ${idx})`;
      idx += 1;
    }

    const duplicated: StickerProduct = {
      ...product,
      id: createId("prod"),
      name: copyName,
      code: "",
      updatedAt: new Date().toISOString(),
    };
    onChangeProducts([duplicated, ...products]);
    onSelectProduct(duplicated.id);
    onNotify(`"${copyName}"(으)로 복제했습니다.`);
  };

  const handleDelete = (id: string) => {
    const target = products.find((p) => p.id === id);
    const next = products.filter((p) => p.id !== id);
    onChangeProducts(next);
    setConfirmDeleteId(null);

    if (selectedProductId === id) {
      onSelectProduct(next.length > 0 ? next[0].id : "");
    }
    if (target) {
      onNotify(`"${target.name}" 제품을 삭제했습니다.`);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const code = form.code.trim();
    const newRollDiameterMm = Number(form.newRollDiameterMm);
    const coreOuterDiameterMm = Number(form.coreOuterDiameterMm);
    const newRollQuantity = Number(form.newRollQuantity);
    const labelLengthMm = Number(form.labelLengthMm) || 0;
    const labelGapMm = Number(form.labelGapMm) || 0;
    const acrossCount = Math.max(1, Math.floor(Number(form.acrossCount) || 1));

    if (!name) {
      setFormError("제품명을 입력해 주세요.");
      return;
    }
    if (
      products.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())
    ) {
      setFormError(`이미 등록된 제품명("${name}")입니다.`);
      return;
    }
    if (
      code &&
      products.some((p) => p.code.trim().toLowerCase() === code.toLowerCase())
    ) {
      setFormError(`이미 사용 중인 품목코드("${code}")입니다.`);
      return;
    }
    if (!Number.isFinite(coreOuterDiameterMm) || coreOuterDiameterMm <= 0) {
      setFormError("가운데 지관 바깥 지름을 0보다 크게 입력해 주세요.");
      return;
    }
    if (
      !Number.isFinite(newRollDiameterMm) ||
      newRollDiameterMm <= coreOuterDiameterMm
    ) {
      setFormError("새 롤 바깥 지름은 지관 지름보다 커야 합니다.");
      return;
    }
    if (!Number.isFinite(newRollQuantity) || newRollQuantity <= 0) {
      setFormError("새 롤 총 수량을 1장 이상 입력해 주세요.");
      return;
    }

    const newItem: StickerProduct = {
      id: createId("prod"),
      name,
      code,
      newRollDiameterMm,
      coreOuterDiameterMm,
      newRollQuantity,
      labelLengthMm,
      labelGapMm,
      acrossCount,
      noteThicknessUm: null,
      memo: form.memo.trim(),
      updatedAt: new Date().toISOString(),
    };

    onChangeProducts([newItem, ...products]);
    onSelectProduct(newItem.id);
    setIsCreateOpen(false);
    setForm(EMPTY_NEW_FORM);
    setFormError("");
    onNotify(`"${name}" 제품을 등록했습니다.`);
  };

  return (
    <aside className="jt-card" aria-label="제품 목록">
      <div className="jt-card-header" style={{ marginBottom: "12px" }}>
        <div>
          <h2 className="jt-card-title">제품 목록</h2>
          <p className="jt-card-desc">
            총 <strong className="jt-num">{products.length}</strong>개 등록됨
          </p>
        </div>
        <button
          type="button"
          className="jt-btn jt-btn-primary jt-btn-sm"
          onClick={() => {
            setForm(EMPTY_NEW_FORM);
            setFormError("");
            setIsCreateOpen(true);
          }}
        >
          + 새 제품
        </button>
      </div>

      {/* 검색 필터 (전체 / 제품명 / 코드) + 검색창 */}
      <div style={{ marginBottom: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <div
          className="jt-segmented"
          style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}
          role="group"
          aria-label="검색 필터 선택"
        >
          {(
            [
              { id: "all", label: "전체" },
              { id: "name", label: "제품명" },
              { id: "code", label: "코드" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="jt-seg-item"
              style={{ minHeight: "28px" }}
              aria-pressed={searchFilter === tab.id}
              onClick={() => setSearchFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          className="jt-input"
          style={{ minHeight: "34px", fontSize: "var(--fs-xs)" }}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            searchFilter === "name"
              ? "제품명으로만 검색..."
              : searchFilter === "code"
                ? "품목코드로만 검색..."
                : "전체(제품명·코드) 검색..."
          }
          aria-label="제품 검색"
        />
      </div>

      {/* 제품 목록 리스트 */}
      <div className="jt-product-list">
        {/* 직접 입력 옵션 */}
        <button
          type="button"
          className="jt-product-item"
          data-selected={selectedProductId === ""}
          onClick={() => onSelectProduct("")}
          style={{ cursor: "pointer" }}
        >
          <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)" }}>
            직접 입력 (제품 미선택)
          </div>
          <div
            style={{
              fontSize: "var(--fs-xs)",
              color: "var(--color-text-secondary)",
              marginTop: "2px",
            }}
          >
            새 롤 기준을 매번 직접 입력해 계산
          </div>
        </button>

        {filteredProducts.length === 0 ? (
          <div
            style={{
              padding: "20px 12px",
              textAlign: "center",
              fontSize: "var(--fs-xs)",
              color: "var(--color-text-secondary)",
              border: "1px dashed var(--color-border)",
              borderRadius: "var(--r-md)",
            }}
          >
            {products.length === 0
              ? "등록된 제품이 없습니다."
              : "검색 결과가 없습니다."}
          </div>
        ) : (
          filteredProducts.map((prod) => {
            const isSelected = prod.id === selectedProductId;
            return (
              <div
                key={prod.id}
                className="jt-product-item"
                data-selected={isSelected}
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(prod.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    color: "inherit",
                    fontFamily: "inherit",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "var(--fs-sm)",
                        color: isSelected
                          ? "var(--color-text-selected)"
                          : "var(--color-text)",
                      }}
                    >
                      {prod.name}
                    </span>
                    {prod.code && (
                      <span
                        className="jt-tag jt-num"
                        style={{ fontSize: "11px" }}
                      >
                        {prod.code}
                      </span>
                    )}
                  </div>

                  <div
                    className="jt-num"
                    style={{
                      marginTop: "4px",
                      fontSize: "var(--fs-xs)",
                      color: "var(--color-text-secondary)",
                    }}
                  >
                    새 롤 {prod.newRollDiameterMm}mm · 지관{" "}
                    {prod.coreOuterDiameterMm}mm ·{" "}
                    {formatNumber(prod.newRollQuantity)}장
                  </div>
                </button>

                {/* 수정 · 복제 · 삭제 버튼 */}
                <div
                  style={{
                    marginTop: "8px",
                    paddingTop: "8px",
                    borderTop: "1px solid var(--color-split)",
                    display: "flex",
                    gap: "4px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="jt-btn jt-btn-edit jt-btn-sm"
                    style={{ minHeight: "26px", padding: "0 8px" }}
                    onClick={() => onEditProduct(prod.id)}
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    className="jt-btn jt-btn-duplicate jt-btn-sm"
                    style={{ minHeight: "26px", padding: "0 8px" }}
                    onClick={() => handleDuplicate(prod)}
                  >
                    복제
                  </button>

                  {confirmDeleteId === prod.id ? (
                    <>
                      <button
                        type="button"
                        className="jt-btn jt-btn-danger-solid jt-btn-sm"
                        style={{ minHeight: "26px", padding: "0 8px" }}
                        onClick={() => handleDelete(prod.id)}
                      >
                        삭제 확인
                      </button>
                      <button
                        type="button"
                        className="jt-btn jt-btn-default jt-btn-sm"
                        style={{ minHeight: "26px", padding: "0 8px" }}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        취소
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="jt-btn jt-btn-danger jt-btn-sm"
                      style={{ minHeight: "26px", padding: "0 8px" }}
                      onClick={() => setConfirmDeleteId(prod.id)}
                    >
                      삭제
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 새 제품 등록 모달 */}
      {isCreateOpen && (
        <div
          className="jt-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-product-title"
        >
          <div className="jt-modal">
            <div className="jt-card-header">
              <div>
                <h3 id="create-product-title" className="jt-card-title">
                  새 제품 기준 등록
                </h3>
                <p className="jt-card-desc">
                  제품별 새 롤 지름, 지관(빈 공간) 지름, 총 수량을 입력하세요.
                </p>
              </div>
              <button
                type="button"
                className="jt-btn jt-btn-default jt-btn-sm"
                onClick={() => setIsCreateOpen(false)}
              >
                닫기
              </button>
            </div>

            {formError && (
              <div
                className="jt-alert jt-alert-error"
                style={{ marginBottom: "16px" }}
                role="alert"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit}>
              <div className="jt-form-grid">
                <div className="jt-field">
                  <label htmlFor="new-prod-name" className="jt-label">
                    <span>
                      제품명<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <input
                    id="new-prod-name"
                    type="text"
                    className="jt-input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="예: 수분 앰플 50ml 라벨"
                  />
                </div>

                <div className="jt-field">
                  <label htmlFor="new-prod-code" className="jt-label">
                    <span>품목코드 (선택)</span>
                  </label>
                  <input
                    id="new-prod-code"
                    type="text"
                    className="jt-input jt-num"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="예: JT-LBL-050"
                  />
                </div>

                <div className="jt-field">
                  <label htmlFor="new-prod-dia" className="jt-label">
                    <span>
                      새 롤 바깥 지름<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="new-prod-dia"
                      type="number"
                      step="0.1"
                      className="jt-input jt-input-num"
                      value={form.newRollDiameterMm}
                      onChange={(e) =>
                        setForm({ ...form, newRollDiameterMm: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">mm</span>
                  </div>
                </div>

                <div className="jt-field">
                  <label htmlFor="new-prod-qty" className="jt-label">
                    <span>
                      새 롤 총 수량<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="new-prod-qty"
                      type="number"
                      step="1"
                      className="jt-input jt-input-num"
                      value={form.newRollQuantity}
                      onChange={(e) =>
                        setForm({ ...form, newRollQuantity: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">장</span>
                  </div>
                </div>

                <div className="jt-field jt-field-full">
                  <label htmlFor="new-prod-core" className="jt-label">
                    <span>
                      가운데 빈 공간(지관) 바깥 지름
                      <span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="new-prod-core"
                      type="number"
                      step="0.1"
                      className="jt-input jt-input-num"
                      value={form.coreOuterDiameterMm}
                      onChange={(e) =>
                        setForm({ ...form, coreOuterDiameterMm: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">mm</span>
                  </div>
                  <div className="jt-chip-row">
                    {CORE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className="jt-chip"
                        aria-pressed={
                          Number(form.coreOuterDiameterMm) === preset.value
                        }
                        onClick={() =>
                          setForm({
                            ...form,
                            coreOuterDiameterMm: String(preset.value),
                          })
                        }
                      >
                        {preset.label} ({preset.value}mm)
                      </button>
                    ))}
                  </div>
                </div>

                <div className="jt-field">
                  <label htmlFor="new-prod-len" className="jt-label">
                    <span>스티커 1장 길이 (선택)</span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="new-prod-len"
                      type="number"
                      step="0.1"
                      min="0"
                      className="jt-input jt-input-num"
                      value={form.labelLengthMm}
                      onChange={(e) =>
                        setForm({ ...form, labelLengthMm: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">mm</span>
                  </div>
                </div>

                <div className="jt-field">
                  <label htmlFor="new-prod-gap" className="jt-label">
                    <span>스티커 간격 (선택)</span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="new-prod-gap"
                      type="number"
                      step="0.1"
                      min="0"
                      className="jt-input jt-input-num"
                      value={form.labelGapMm}
                      onChange={(e) =>
                        setForm({ ...form, labelGapMm: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">mm</span>
                  </div>
                </div>

                <div className="jt-field jt-field-full">
                  <label htmlFor="new-prod-memo" className="jt-label">
                    <span>메모 (선택)</span>
                  </label>
                  <input
                    id="new-prod-memo"
                    type="text"
                    className="jt-input"
                    value={form.memo}
                    onChange={(e) => setForm({ ...form, memo: e.target.value })}
                    placeholder="예: 유광 코팅 아트지"
                  />
                </div>
              </div>

              <div
                className="jt-alert jt-alert-info"
                style={{
                  marginTop: "14px",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "12px 20px",
                  fontSize: "var(--fs-xs)",
                }}
              >
                <span>
                  도넛 단면적:{" "}
                  <strong className="jt-num">
                    {formatNumber(preview.areaMm2, 0)} mm²
                  </strong>
                </span>
                <span>
                  자동 역산 1겹 두께:{" "}
                  <strong className="jt-num">
                    {preview.derivedUm !== null
                      ? `${formatNumber(preview.derivedUm, 1)} µm`
                      : "-"}
                  </strong>
                </span>
              </div>

              <div
                style={{
                  marginTop: "20px",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "8px",
                }}
              >
                <button
                  type="button"
                  className="jt-btn jt-btn-default"
                  onClick={() => setIsCreateOpen(false)}
                >
                  취소
                </button>
                <button type="submit" className="jt-btn jt-btn-primary">
                  제품 저장
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
}
