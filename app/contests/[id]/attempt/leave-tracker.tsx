'use client'
// 응시 화면의 이탈 감지와 안내 (PLAN 단계 23) — 브라우저 코드
// 근거: DESIGN 4.2(화면 위쪽 안내 문구), DESIGN 6.7-2, R-LV-1, R-LV-4
// - 다른 탭으로 가면(문서가 숨겨짐) 또는 다른 창으로 가면(창이 초점을 잃음) 서버에 「1회」만 알린다.
//   두 일이 한꺼번에 일어나도 돌아오기 전까지는 한 번으로 센다.
// - 이 파일은 키나 DB를 쓰지 않는다. 서버 액션(recordLeave)만 부른다.
import { useEffect, useRef, useState } from 'react'
import { recordLeave } from './leave-action'

export default function LeaveTracker({ contestId, initialCount }: { contestId: string; initialCount: number }) {
  const [count, setCount] = useState(initialCount)
  const away = useRef(false)

  useEffect(() => {
    const leave = () => {
      if (away.current) return
      away.current = true
      recordLeave(contestId)
        .then((n) => {
          if (typeof n === 'number') setCount(n)
        })
        .catch(() => {
          // 기록에 실패해도 응시는 계속한다(이탈은 점수와 무관, R-LV-2).
        })
    }
    const back = () => {
      away.current = false
    }
    const onVisibility = () => (document.visibilityState === 'hidden' ? leave() : back())

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', leave)
    window.addEventListener('focus', back)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', back)
    }
  }, [contestId])

  return <p role="status">응시 화면을 {count}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</p>
}
