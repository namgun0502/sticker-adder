"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppHeader, type AppTab, type DbSyncStatus } from "@/components/AppHeader";
import { CalculatorPanel } from "@/components/CalculatorPanel";
import { HistoryPanel } from "@/components/HistoryPanel";
import { ProductManager } from "@/components/ProductManager";
import {
  DEFAULT_SAMPLE_PRODUCTS,
  loadProducts,
  loadRecords,
  loadTheme,
  saveProducts,
  saveRecords,
  saveTheme,
} from "@/lib/storage";
import {
  clearAllRecordsFromDb,
  deleteProductFromDb,
  deleteRecordFromDb,
  fetchAllFromDb,
  insertRecordToDb,
  isSupabaseConfigured,
  setRuntimeSupabaseConfig,
  upsertProductToDb,
  upsertProductsToDb,
  upsertRecordsToDb,
} from "@/lib/supabase";
import type {
  MeasureMode,
  MeasurementRecord,
  RoundingMode,
  StickerProduct,
} from "@/lib/types";

interface StickerAppProps {
  /** 서버(Cloudflare Workers 런타임 또는 .env.local)에서 읽어온 Supabase 주소 */
  initialSupabaseUrl: string;
  /** 서버에서 읽어온 Supabase Public Anon Key */
  initialSupabaseAnonKey: string;
}

/**
 * 잔량 롤 스티커 계산기 클라이언트 앱 본체 (components/StickerApp.tsx)
 *
 * - 서버에서 넘겨받은 런타임 환경변수를 등록하므로,
 *   Cloudflare 빌드 변수/런타임 비밀키 어느 쪽에 설정해도 모두 정상 동작합니다.
 */
export function StickerApp({
  initialSupabaseUrl,
  initialSupabaseAnonKey,
}: StickerAppProps) {
  // 렌더링 직전 런타임 Supabase 설정 주입
  setRuntimeSupabaseConfig(initialSupabaseUrl, initialSupabaseAnonKey);

  const [activeTab, setActiveTab] = useState<AppTab>("calculator");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [dbStatus, setDbStatus] = useState<DbSyncStatus>("checking");
  const [dbErrorDetail, setDbErrorDetail] = useState<string>("");
  const [products, setProducts] = useState<StickerProduct[]>(
    DEFAULT_SAMPLE_PRODUCTS
  );
  const [records, setRecords] = useState<MeasurementRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // 계산기 입력 상태
  const [selectedProductId, setSelectedProductId] = useState<string>(
    DEFAULT_SAMPLE_PRODUCTS[0].id
  );
  const [newRollDiameter, setNewRollDiameter] = useState<string>(
    String(DEFAULT_SAMPLE_PRODUCTS[0].newRollDiameterMm)
  );
  const [coreDiameter, setCoreDiameter] = useState<string>(
    String(DEFAULT_SAMPLE_PRODUCTS[0].coreOuterDiameterMm)
  );
  const [newRollQuantity, setNewRollQuantity] = useState<string>(
    String(DEFAULT_SAMPLE_PRODUCTS[0].newRollQuantity)
  );
  const [labelLength, setLabelLength] = useState<string>(
    String(DEFAULT_SAMPLE_PRODUCTS[0].labelLengthMm)
  );
  const [labelGap, setLabelGap] = useState<string>(
    String(DEFAULT_SAMPLE_PRODUCTS[0].labelGapMm)
  );
  const [acrossCount, setAcrossCount] = useState<string>(
    String(DEFAULT_SAMPLE_PRODUCTS[0].acrossCount)
  );
  const [measureMode, setMeasureMode] = useState<MeasureMode>("outerDiameter");
  const [measuredValue, setMeasuredValue] = useState<string>("150");
  // 기본 끝자리 처리: 보수적인 재고 관리를 위해 '버림(floor)' 사용
  const [roundingMode, setRoundingMode] = useState<RoundingMode>("floor");

  // 화면 우측 하단 안내 토스트
  const [toastMessage, setToastMessage] = useState<string>("");

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // 토스트 3초 후 자동 사라짐
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  /** 제품을 선택하면 그 제품에 등록된 새 롤 규격(지름·지관·수량·길이·간격·열 수)을 채워줌 */
  const applyProductToCalculator = useCallback(
    (productId: string, sourceProducts: StickerProduct[] = products) => {
      setSelectedProductId(productId);
      if (!productId) return;
      const found = sourceProducts.find((p) => p.id === productId);
      if (!found) return;
      setNewRollDiameter(String(found.newRollDiameterMm));
      setCoreDiameter(String(found.coreOuterDiameterMm));
      setNewRollQuantity(String(found.newRollQuantity));
      setLabelLength(String(found.labelLengthMm));
      setLabelGap(String(found.labelGapMm));
      setAcrossCount(String(found.acrossCount));

      // 기존 입력된 측정값이 새로 선택한 제품의 새 롤 기준보다 크면 상한선으로 자동 조정
      setMeasuredValue((prev) => {
        const currentNum = Number(prev);
        if (!Number.isFinite(currentNum)) return prev;
        const maxVal =
          measureMode === "outerDiameter"
            ? found.newRollDiameterMm
            : Math.floor(((found.newRollDiameterMm - found.coreOuterDiameterMm) / 2) * 10) / 10;
        return currentNum > maxVal ? String(maxVal) : prev;
      });
    },
    [products, measureMode]
  );

  /** Supabase 클라우드 DB에서 최신 제품과 이력을 불러오는 함수 */
  const syncFromSupabase = useCallback(
    async (notifySuccess = false) => {
      setRuntimeSupabaseConfig(initialSupabaseUrl, initialSupabaseAnonKey);

      if (!isSupabaseConfigured()) {
        setDbStatus("local");
        setDbErrorDetail(
          "Supabase 환경변수(NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)가 설정되지 않았습니다."
        );
        if (notifySuccess) {
          showToast("Supabase 환경변수가 비어 있어 로컬 모드로 동작 중입니다.");
        }
        return;
      }

      setDbStatus("checking");
      setDbErrorDetail("");
      const res = await fetchAllFromDb();
      if (!res.ok) {
        setDbStatus("local");
        setDbErrorDetail(res.error);
        if (notifySuccess) {
          showToast(`DB 연결 실패: ${res.error}`);
        }
        return;
      }

      setDbStatus("connected");
      setDbErrorDetail("");

      // DB가 완전히 비어 있고 로컬에 기존 데이터가 있으면 자동으로 DB에 올려주기
      if (res.products.length === 0) {
        const localProds = loadProducts();
        if (localProds.length > 0) {
          await upsertProductsToDb(localProds);
          setProducts(localProds);
        }
      } else {
        setProducts(res.products);
        applyProductToCalculator(res.products[0].id, res.products);
      }

      if (res.records.length === 0) {
        const localRecs = loadRecords();
        if (localRecs.length > 0) {
          await upsertRecordsToDb(localRecs);
          setRecords(localRecs);
        }
      } else {
        setRecords(res.records);
      }

      if (notifySuccess) {
        showToast("Supabase DB와 동기화를 완료했습니다.");
      }
    },
    [initialSupabaseUrl, initialSupabaseAnonKey, applyProductToCalculator, showToast]
  );

  // 첫 렌더링 시 로컬 캐시 먼저 띄우고, 이어서 Supabase DB와 동기화
  useEffect(() => {
    const savedTheme = loadTheme();
    const savedProducts = loadProducts();
    const savedRecords = loadRecords();

    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);

    setProducts(savedProducts);
    setRecords(savedRecords);

    if (savedProducts.length > 0) {
      const first = savedProducts[0];
      setSelectedProductId(first.id);
      setNewRollDiameter(String(first.newRollDiameterMm));
      setCoreDiameter(String(first.coreOuterDiameterMm));
      setNewRollQuantity(String(first.newRollQuantity));
      setLabelLength(String(first.labelLengthMm));
      setLabelGap(String(first.labelGapMm));
      setAcrossCount(String(first.acrossCount));
    } else {
      setSelectedProductId("");
    }
    setIsLoaded(true);

    void syncFromSupabase(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 제품/이력 변경 시 로컬 캐시(localStorage)도 항상 함께 백업 저장
  useEffect(() => {
    if (!isLoaded) return;
    saveProducts(products);
  }, [products, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    saveRecords(records);
  }, [records, isLoaded]);

  const handleToggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    saveTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  };

  /** 제품 목록 변경(추가/수정/복제/삭제) 시 상태와 Supabase DB를 함께 동기화 */
  const handleChangeProducts = (nextProducts: StickerProduct[]) => {
    const prevMap = new Map(products.map((p) => [p.id, p]));
    const nextMap = new Map(nextProducts.map((p) => [p.id, p]));

    setProducts(nextProducts);

    if (dbStatus === "connected") {
      for (const item of nextProducts) {
        const old = prevMap.get(item.id);
        if (!old || old.updatedAt !== item.updatedAt) {
          void upsertProductToDb(item);
        }
      }
      for (const old of products) {
        if (!nextMap.has(old.id)) {
          void deleteProductFromDb(old.id);
        }
      }
    }
  };

  /** 측정 이력 변경(단건 삭제/전체 비우기) 시 상태와 Supabase DB를 함께 동기화 */
  const handleChangeRecords = (nextRecords: MeasurementRecord[]) => {
    const nextMap = new Map(nextRecords.map((r) => [r.id, r]));
    setRecords(nextRecords);

    if (dbStatus === "connected") {
      if (nextRecords.length === 0 && records.length > 0) {
        void clearAllRecordsFromDb();
      } else {
        for (const old of records) {
          if (!nextMap.has(old.id)) {
            void deleteRecordFromDb(old.id);
          }
        }
      }
    }
  };

  const handleUseProductInCalculator = (productId: string) => {
    applyProductToCalculator(productId);
    setActiveTab("calculator");
    const found = products.find((p) => p.id === productId);
    if (found) {
      showToast(`"${found.name}" 기준값을 계산기에 불러왔습니다.`);
    }
  };

  const handleSaveRecord = (record: MeasurementRecord) => {
    setRecords((prev) => [record, ...prev]);
    if (dbStatus === "connected") {
      void insertRecordToDb(record);
    }
    showToast("측정 이력에 저장했습니다.");
  };

  const handleRestoreBackup = (
    nextProducts: StickerProduct[],
    nextRecords: MeasurementRecord[]
  ) => {
    setProducts(nextProducts);
    setRecords(nextRecords);
    if (dbStatus === "connected") {
      void upsertProductsToDb(nextProducts);
      void upsertRecordsToDb(nextRecords);
    }
    if (nextProducts.length > 0) {
      applyProductToCalculator(nextProducts[0].id, nextProducts);
    } else {
      setSelectedProductId("");
    }
  };

  return (
    <div className="jt-shell">
      <AppHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        productCount={products.length}
        recordCount={records.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        dbStatus={dbStatus}
        dbErrorDetail={dbErrorDetail}
        onRefreshDb={() => void syncFromSupabase(true)}
      />

      <main className="jt-main">
        {dbStatus === "local" && dbErrorDetail && (
          <div
            className="jt-alert jt-alert-warning"
            style={{ marginBottom: "16px", fontSize: "var(--fs-xs)" }}
            role="status"
          >
            <strong>로컬 저장 모드로 동작 중:</strong> {dbErrorDetail}
          </div>
        )}

        {activeTab === "calculator" && (
          <CalculatorPanel
            products={products}
            selectedProductId={selectedProductId}
            onSelectProduct={(id) => applyProductToCalculator(id)}
            newRollDiameter={newRollDiameter}
            onNewRollDiameterChange={setNewRollDiameter}
            coreDiameter={coreDiameter}
            onCoreDiameterChange={setCoreDiameter}
            newRollQuantity={newRollQuantity}
            onNewRollQuantityChange={setNewRollQuantity}
            labelLength={labelLength}
            onLabelLengthChange={setLabelLength}
            labelGap={labelGap}
            onLabelGapChange={setLabelGap}
            acrossCount={acrossCount}
            onAcrossCountChange={setAcrossCount}
            measureMode={measureMode}
            onMeasureModeChange={setMeasureMode}
            measuredValue={measuredValue}
            onMeasuredValueChange={setMeasuredValue}
            roundingMode={roundingMode}
            onRoundingModeChange={setRoundingMode}
            onSaveRecord={handleSaveRecord}
            onGoProducts={() => setActiveTab("products")}
          />
        )}

        {activeTab === "products" && (
          <ProductManager
            products={products}
            onChangeProducts={handleChangeProducts}
            onUseProductInCalculator={handleUseProductInCalculator}
            onNotify={showToast}
          />
        )}

        {activeTab === "history" && (
          <HistoryPanel
            records={records}
            products={products}
            onChangeRecords={handleChangeRecords}
            onRestoreBackup={handleRestoreBackup}
            onNotify={showToast}
          />
        )}
      </main>

      <footer className="jt-footer">
        Janytree Inc. · 잔량 롤 스티커 계산기 (가운데 빈 공간 제외 도넛 단면적 비례 방식)
      </footer>

      {toastMessage && (
        <div className="jt-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
