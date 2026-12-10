import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "퀴즈 대회",
};

// 커밋 번호 앞 7자리. Vercel이 배포 때 넣는 값이며, 로컬에서는 없으므로 「로컬」을 보인다(PRD 4절, 공고 2.6.9).
const buildSha =
  process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "로컬";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        {children}
        <footer>
          <span data-testid="build-sha">{buildSha}</span>{" "}
          <span data-testid="submitter">1983 지아영</span>
        </footer>
      </body>
    </html>
  );
}
