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

interface ProductManagerProps {
  /** 등록된 전체 제품 목록 */
  products: StickerProduct[];
  /** 제품 목록 저장/갱신 콜백 */
  onChangeProducts: (nextProducts: StickerProduct[]) => void;
  /** 선택한 제품으로 바로 계산기 탭 이동 */
  onUseProductInCalculator: (productId: string) => void;
  /** 사용자에게 짧은 알림 띄우기 */
  onNotify: (message: string) => void;
}

interface ProductFormState {
  name: string;
  code: string;
  newRollDiameterMm: string;
  coreOuterDiameterMm: string;
  newRollQuantity: string;
  labelLengthMm: string;
  labelGapMm: string;
  acrossCount: string;
  noteThicknessUm: string;
  memo: string;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  code: "",
  newRollDiameterMm: "210",
  coreOuterDiameterMm: "82",
  newRollQuantity: "1000",
  labelLengthMm: "80",
  labelGapMm: "3",
  acrossCount: "1",
  noteThicknessUm: "",
  memo: "",
};

/**
 * 제품별 기준값 관리 화면 (components/ProductManager.tsx)
 *
 * 각 제품마다 스티커 길이, 간격, 지관(빈 공간) 지름, 새 롤 지름·수량, 참고 두께를
 * 독립적으로 등록하고 수정·삭제할 수 있습니다.
 */
export function ProductManager({
  products,
  onChangeProducts,
  onUseProductInCalculator,
  onNotify,
}: ProductManagerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  // 삭제 실수 방지를 위한 인라인 확인 대상 ID
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.memo.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  // 폼 입력 중 실시간 미리보기 (새 롤 도넛 단면적 + 자동 역산 1겹 두께)
  const formPreview = useMemo(() => {
    const dNew = Number(form.newRollDiameterMm);
    const dCore = Number(form.coreOuterDiameterMm);
    const qty = Number(form.newRollQuantity);
    const len = Number(form.labelLengthMm) || 0;
    const gap = Number(form.labelGapMm) || 0;
    const across = Number(form.acrossCount) || 1;

    const areaMm2 =
      dNew > dCore && dCore > 0 ? calculateAnnulusAreaMm2(dNew, dCore) : 0;
    const derivedUm = deriveThicknessUm({
      newRollDiameterMm: dNew,
      coreOuterDiameterMm: dCore,
      newRollQuantity: qty,
      labelLengthMm: len,
      labelGapMm: gap,
      acrossCount: across,
    });
    const pitchMm = len + gap;
    const totalLengthM =
      qty > 0 && pitchMm > 0 ? ((qty / across) * pitchMm) / 1000 : 0;

    return { areaMm2, derivedUm, pitchMm, totalLengthM };
  }, [form]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (product: StickerProduct) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      code: product.code,
      newRollDiameterMm: String(product.newRollDiameterMm),
      coreOuterDiameterMm: String(product.coreOuterDiameterMm),
      newRollQuantity: String(product.newRollQuantity),
      labelLengthMm: String(product.labelLengthMm),
      labelGapMm: String(product.labelGapMm),
      acrossCount: String(product.acrossCount),
      noteThicknessUm:
        product.noteThicknessUm !== null && product.noteThicknessUm !== undefined
          ? String(product.noteThicknessUm)
          : "",
      memo: product.memo,
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleDuplicate = (product: StickerProduct) => {
    // 제품명과 품목코드가 중복되지 않도록 이름에 번호를 붙이고 코드는 비워서 복제합니다.
    const existingNames = new Set(
      products.map((p) => p.name.trim().toLowerCase())
    );
    let copyName = `${product.name.trim()} (복사본)`;
    let copyIndex = 2;
    while (existingNames.has(copyName.toLowerCase())) {
      copyName = `${product.name.trim()} (복사본 ${copyIndex})`;
      copyIndex += 1;
    }

    const duplicated: StickerProduct = {
      ...product,
      id: createId("prod"),
      name: copyName,
      code: "",
      updatedAt: new Date().toISOString(),
    };
    onChangeProducts([duplicated, ...products]);
    onNotify(`"${copyName}"(으)로 복제했습니다. 필요 시 품목코드를 입력해 주세요.`);
  };

  const handleDelete = (id: string) => {
    const target = products.find((p) => p.id === id);
    onChangeProducts(products.filter((p) => p.id !== id));
    setConfirmDeleteId(null);
    if (target) {
      onNotify(`"${target.name}" 제품을 삭제했습니다.`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const newRollDiameterMm = Number(form.newRollDiameterMm);
    const coreOuterDiameterMm = Number(form.coreOuterDiameterMm);
    const newRollQuantity = Number(form.newRollQuantity);
    const labelLengthMm = Number(form.labelLengthMm);
    const labelGapMm = Number(form.labelGapMm) || 0;
    const acrossCount = Math.max(1, Math.floor(Number(form.acrossCount) || 1));
    const noteThicknessUm = form.noteThicknessUm.trim()
      ? Number(form.noteThicknessUm)
      : null;

    if (!name) {
      setFormError("제품명을 입력해 주세요.");
      return;
    }

    // 수정 중인 자기 자신을 제외한 나머지 제품들과 제품명·품목코드 중복 검사
    const normalizedName = name.toLowerCase();
    const normalizedCode = form.code.trim().toLowerCase();

    const isDuplicateName = products.some(
      (p) => p.id !== editingId && p.name.trim().toLowerCase() === normalizedName
    );
    if (isDuplicateName) {
      setFormError(
        `이미 등록된 제품명("${name}")입니다. 다른 제품명을 입력해 주세요.`
      );
      return;
    }

    if (normalizedCode) {
      const isDuplicateCode = products.some(
        (p) =>
          p.id !== editingId &&
          p.code.trim().toLowerCase() === normalizedCode
      );
      if (isDuplicateCode) {
        setFormError(
          `이미 사용 중인 품목코드("${form.code.trim()}")입니다. 다른 품목코드를 입력해 주세요.`
        );
        return;
      }
    }
    if (!Number.isFinite(coreOuterDiameterMm) || coreOuterDiameterMm <= 0) {
      setFormError("가운데 빈 공간(지관) 바깥 지름을 0보다 크게 입력해 주세요.");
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
    if (!Number.isFinite(labelLengthMm) || labelLengthMm <= 0) {
      setFormError("스티커 1장 길이를 0보다 크게 입력해 주세요.");
      return;
    }
    if (noteThicknessUm !== null && (!Number.isFinite(noteThicknessUm) || noteThicknessUm <= 0)) {
      setFormError("참고 두께(µm)를 입력하려면 0보다 큰 숫자를 입력해 주세요.");
      return;
    }

    const nextItem: StickerProduct = {
      id: editingId ?? createId("prod"),
      name,
      code: form.code.trim(),
      newRollDiameterMm,
      coreOuterDiameterMm,
      newRollQuantity,
      labelLengthMm,
      labelGapMm,
      acrossCount,
      noteThicknessUm,
      memo: form.memo.trim(),
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      onChangeProducts(
        products.map((p) => (p.id === editingId ? nextItem : p))
      );
      onNotify(`"${name}" 제품 정보를 수정했습니다.`);
    } else {
      onChangeProducts([nextItem, ...products]);
      onNotify(`"${name}" 제품을 등록했습니다.`);
    }
    setIsModalOpen(false);
  };

  return (
    <section className="jt-card" aria-label="제품별 롤 스티커 기준 관리">
      <div className="jt-card-header">
        <div>
          <h2 className="jt-card-title">제품별 스티커 롤 기준 관리</h2>
          <p className="jt-card-desc">
            제품마다 다른 스티커 길이·간격·지관 크기·새 롤 기준을 등록해 두면 클릭 한 번으로 잔량을 계산할 수 있습니다.
          </p>
        </div>

        <button
          type="button"
          className="jt-btn jt-btn-primary"
          onClick={openCreateModal}
        >
          + 새 제품 등록
        </button>
      </div>

      {/* 검색창 */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          marginBottom: "16px",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          type="search"
          className="jt-input"
          style={{ maxWidth: "360px" }}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="제품명, 품목코드, 메모 검색..."
          aria-label="제품 검색"
        />
        <span style={{ fontSize: "var(--fs-xs)", color: "var(--color-text-secondary)" }}>
          총 <strong className="jt-num">{filteredProducts.length}</strong>개 제품
        </span>
      </div>

      {/* 제품 테이블 */}
      {filteredProducts.length === 0 ? (
        <div className="jt-empty">
          <p style={{ margin: "0 0 12px" }}>
            {products.length === 0
              ? "등록된 제품이 아직 없습니다. 첫 번째 스티커 제품을 등록해 보세요."
              : "검색 조건에 맞는 제품이 없습니다."}
          </p>
          {products.length === 0 && (
            <button
              type="button"
              className="jt-btn jt-btn-primary"
              onClick={openCreateModal}
            >
              + 첫 제품 등록하기
            </button>
          )}
        </div>
      ) : (
        <div className="jt-table-wrap">
          <table className="jt-table">
            <thead>
              <tr>
                <th>제품명 / 코드</th>
                <th className="jt-th-num">새 롤 지름</th>
                <th className="jt-th-num">지관(빈 공간)</th>
                <th className="jt-th-num">새 롤 수량</th>
                <th className="jt-th-num">길이 + 간격 (피치)</th>
                <th className="jt-th-num">역산 1겹 두께</th>
                <th className="jt-th-num">유효 단면적</th>
                <th>작업</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((prod) => {
                const pitchMm = prod.labelLengthMm + prod.labelGapMm;
                const areaMm2 = calculateAnnulusAreaMm2(
                  prod.newRollDiameterMm,
                  prod.coreOuterDiameterMm
                );
                const derivedUm = deriveThicknessUm({
                  newRollDiameterMm: prod.newRollDiameterMm,
                  coreOuterDiameterMm: prod.coreOuterDiameterMm,
                  newRollQuantity: prod.newRollQuantity,
                  labelLengthMm: prod.labelLengthMm,
                  labelGapMm: prod.labelGapMm,
                  acrossCount: prod.acrossCount,
                });

                return (
                  <tr key={prod.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{prod.name}</div>
                      <div
                        style={{
                          fontSize: "var(--fs-xs)",
                          color: "var(--color-text-secondary)",
                          display: "flex",
                          gap: "6px",
                          flexWrap: "wrap",
                          marginTop: "2px",
                        }}
                      >
                        {prod.code && <span className="jt-num">{prod.code}</span>}
                        {prod.acrossCount > 1 && (
                          <span className="jt-tag jt-tag-accent">
                            {prod.acrossCount}열
                          </span>
                        )}
                        {prod.memo && <span>{prod.memo}</span>}
                      </div>
                    </td>
                    <td className="jt-td-num">{prod.newRollDiameterMm} mm</td>
                    <td className="jt-td-num">{prod.coreOuterDiameterMm} mm</td>
                    <td className="jt-td-num">
                      {formatNumber(prod.newRollQuantity)} 장
                    </td>
                    <td className="jt-td-num">
                      {prod.labelLengthMm}+{prod.labelGapMm} ={" "}
                      <strong>{pitchMm} mm</strong>
                    </td>
                    <td className="jt-td-num">
                      {derivedUm !== null
                        ? `${formatNumber(derivedUm, 1)} µm`
                        : "-"}
                      {prod.noteThicknessUm ? (
                        <div
                          style={{
                            fontSize: "var(--fs-xs)",
                            color: "var(--color-text-secondary)",
                          }}
                        >
                          메모 {prod.noteThicknessUm}µm
                        </div>
                      ) : null}
                    </td>
                    <td className="jt-td-num">{formatNumber(areaMm2, 0)} mm²</td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="jt-btn jt-btn-accent jt-btn-sm"
                          onClick={() => onUseProductInCalculator(prod.id)}
                        >
                          계산하기
                        </button>
                        <button
                          type="button"
                          className="jt-btn jt-btn-edit jt-btn-sm"
                          onClick={() => openEditModal(prod)}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className="jt-btn jt-btn-duplicate jt-btn-sm"
                          onClick={() => handleDuplicate(prod)}
                        >
                          복제
                        </button>
                        {confirmDeleteId === prod.id ? (
                          <>
                            <button
                              type="button"
                              className="jt-btn jt-btn-danger-solid jt-btn-sm"
                              onClick={() => handleDelete(prod.id)}
                            >
                              삭제 확인
                            </button>
                            <button
                              type="button"
                              className="jt-btn jt-btn-default jt-btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              취소
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="jt-btn jt-btn-danger jt-btn-sm"
                            onClick={() => setConfirmDeleteId(prod.id)}
                          >
                            삭제
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 제품 등록/수정 모달 */}
      {isModalOpen && (
        <div
          className="jt-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="jt-modal">
            <div className="jt-card-header">
              <div>
                <h3 id="product-modal-title" className="jt-card-title">
                  {editingId ? "제품 기준 정보 수정" : "새 제품 기준 등록"}
                </h3>
                <p className="jt-card-desc">
                  새 롤 기준(지름·수량)과 가운데 지관 크기, 제품별 스티커 길이를 입력하세요.
                </p>
              </div>
              <button
                type="button"
                className="jt-btn jt-btn-default jt-btn-sm"
                onClick={() => setIsModalOpen(false)}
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

            <form onSubmit={handleSubmit}>
              <div className="jt-form-grid">
                <div className="jt-field">
                  <label htmlFor="prod-name" className="jt-label">
                    <span>
                      제품명<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    className="jt-input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="예: 수분 앰플 50ml 라벨"
                  />
                </div>

                <div className="jt-field">
                  <label htmlFor="prod-code" className="jt-label">
                    <span>품목코드 (선택)</span>
                  </label>
                  <input
                    id="prod-code"
                    type="text"
                    className="jt-input jt-num"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="예: JT-LBL-050"
                  />
                </div>

                <div className="jt-field">
                  <label htmlFor="prod-new-dia" className="jt-label">
                    <span>
                      새 롤 바깥 지름<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-new-dia"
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
                  <label htmlFor="prod-new-qty" className="jt-label">
                    <span>
                      새 롤 총 수량<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-new-qty"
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
                  <label htmlFor="prod-core-dia" className="jt-label">
                    <span>
                      가운데 빈 공간(지관) 바깥 지름
                      <span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-core-dia"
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
                  <label htmlFor="prod-len" className="jt-label">
                    <span>
                      스티커 1장 길이<span className="jt-label-req">*</span>
                    </span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-len"
                      type="number"
                      step="0.1"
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
                  <label htmlFor="prod-gap" className="jt-label">
                    <span>스티커 간격(갭)</span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-gap"
                      type="number"
                      step="0.1"
                      className="jt-input jt-input-num"
                      value={form.labelGapMm}
                      onChange={(e) =>
                        setForm({ ...form, labelGapMm: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">mm</span>
                  </div>
                </div>

                <div className="jt-field">
                  <label htmlFor="prod-across" className="jt-label">
                    <span>한 줄 열 수</span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-across"
                      type="number"
                      step="1"
                      min="1"
                      className="jt-input jt-input-num"
                      value={form.acrossCount}
                      onChange={(e) =>
                        setForm({ ...form, acrossCount: e.target.value })
                      }
                    />
                    <span className="jt-input-unit">열</span>
                  </div>
                </div>

                <div className="jt-field">
                  <label htmlFor="prod-note-um" className="jt-label">
                    <span>1겹 참고 두께 (메모용, 선택)</span>
                  </label>
                  <div className="jt-input-wrap">
                    <input
                      id="prod-note-um"
                      type="number"
                      step="0.1"
                      className="jt-input jt-input-num"
                      value={form.noteThicknessUm}
                      onChange={(e) =>
                        setForm({ ...form, noteThicknessUm: e.target.value })
                      }
                      placeholder="예: 140"
                    />
                    <span className="jt-input-unit">µm</span>
                  </div>
                </div>

                <div className="jt-field jt-field-full">
                  <label htmlFor="prod-memo" className="jt-label">
                    <span>메모 (선택)</span>
                  </label>
                  <textarea
                    id="prod-memo"
                    className="jt-textarea"
                    value={form.memo}
                    onChange={(e) => setForm({ ...form, memo: e.target.value })}
                    placeholder="예: 유광 코팅 아트지, 납품업체 정보 등"
                  />
                </div>
              </div>

              {/* 실시간 계산 미리보기 */}
              <div
                className="jt-alert jt-alert-info"
                style={{
                  marginTop: "16px",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "12px 20px",
                  fontSize: "var(--fs-xs)",
                }}
              >
                <span>
                  1장 피치:{" "}
                  <strong className="jt-num">{formPreview.pitchMm} mm</strong>
                </span>
                <span>
                  새 롤 총 길이:{" "}
                  <strong className="jt-num">
                    {formatNumber(formPreview.totalLengthM, 1)} m
                  </strong>
                </span>
                <span>
                  도넛 단면적:{" "}
                  <strong className="jt-num">
                    {formatNumber(formPreview.areaMm2, 0)} mm²
                  </strong>
                </span>
                <span>
                  자동 역산 1겹 두께:{" "}
                  <strong className="jt-num">
                    {formPreview.derivedUm !== null
                      ? `${formatNumber(formPreview.derivedUm, 1)} µm`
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
                  onClick={() => setIsModalOpen(false)}
                >
                  취소
                </button>
                <button type="submit" className="jt-btn jt-btn-primary">
                  {editingId ? "수정 저장" : "제품 저장"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
