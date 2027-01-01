import type { Metadata } from 'next'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './globals.css'
export const metadata: Metadata = {
  title: 'Ai:de | 컴공 진로 로드맵',
  description: '전공 수업부터 꿈꾸는 직무까지, 나에게 맞는 개발 프로젝트와 활동을 계획해 보세요.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
