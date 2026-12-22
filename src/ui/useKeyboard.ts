import { useEffect } from 'react'
import { input, releaseInput } from '../lib/store'

/** 키보드 입력 연결 */
export function useKeyboard() {
  useEffect(() => {
    const setKey = (e: KeyboardEvent, on: boolean) => {
      if (e.code === 'ArrowUp') input.forward = on
      else if (e.code === 'ArrowDown') input.backward = on
      else if (e.code === 'ArrowLeft') input.left = on
      else if (e.code === 'ArrowRight') input.right = on
      else if (e.key === 'Shift') input.run = on
    }
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return // 닉네임을 고치는 중
      if (e.code === 'Space') {
        // 페이지 스크롤이나 포커스된 버튼 누름을 막고, 꾹 눌러도 한 번만 뛴다
        e.preventDefault()
        if (!e.repeat) input.jump = true
        return
      }
      setKey(e, true)
    }
    const up = (e: KeyboardEvent) => setKey(e, false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', releaseInput)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', releaseInput)
    }
  }, [])
}
