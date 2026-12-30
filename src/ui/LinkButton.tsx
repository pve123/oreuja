import { useEffect, useState } from 'react'
import type { ShareResult } from '../lib/invite'

/** 「복사했어요」 같은 결과 문구를 보여 주는 시간(ms) */
const RESULT_MS = 2200

/** 링크를 공유창으로 보내거나 복사하는 버튼. 복사했으면 버튼 글로 잠깐 알린다 */
export function LinkButton({ label, className, send }: { label: string; className: string; send: () => Promise<ShareResult> }) {
  const [result, setResult] = useState<string | null>(null)

  useEffect(() => {
    if (!result) return
    const t = setTimeout(() => setResult(null), RESULT_MS)
    return () => clearTimeout(t)
  }, [result])

  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const how = await send()
        if (how === 'copied') setResult('링크를 복사했어요')
        else if (how === 'failed') setResult('복사하지 못했어요')
      }}
    >
      <span aria-live="polite">{result ?? label}</span>
    </button>
  )
}
