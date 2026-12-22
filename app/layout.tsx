import type { Metadata, Viewport } from "next";
import React from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "잔량 롤 스티커 계산기 | Janytree",
  description:
    "새 롤을 기준으로 가운데 빈 공간(지관)을 제외한 도넛 단면적을 계산해 남은 스티커 수량과 길이를 예측합니다.",
  icons: {
    icon: "/brand/logo-mark.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
