import React from "react";
import { StickerApp } from "@/components/StickerApp";

/**
 * 매 요청마다 서버 런타임 환경변수(Cloudflare Workers Secrets 포함)를 읽어
 * 클라이언트에 안전하게 전달할 수 있도록 동적 렌더링으로 설정합니다.
 */
export const dynamic = "force-dynamic";

export default function HomePage() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    "";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    "";

  return (
    <StickerApp
      initialSupabaseUrl={supabaseUrl}
      initialSupabaseAnonKey={supabaseAnonKey}
    />
  );
}
