import { useEffect, useState } from 'react'

/**
 * 기념사진을 폰 공유 창(Web Share API)으로 보낼 파일. 공유할 수 없는 브라우저(대부분의 컴퓨터)면 null.
 * 파일을 미리 만들어 둔다. 누른 뒤에 만들면 iOS 사파리가 사용자가 누른 동작이 아니라고 보고 공유 창을 막는다
 */
export function useShareFile(photo: string | null, fileName: string) {
  const [file, setFile] = useState<{ photo: string; file: File } | null>(null)
  useEffect(() => {
    if (!photo || typeof navigator.canShare !== 'function') return
    let alive = true
    fetch(photo)
      .then((r) => r.blob())
      .then((blob) => {
        const f = new File([blob], fileName, { type: 'image/png' })
        if (alive && navigator.canShare({ files: [f] })) setFile({ photo, file: f })
      })
      .catch(() => {
        // 파일을 못 만들면 저장 버튼만 쓴다
      })
    return () => {
      alive = false
    }
  }, [photo, fileName])
  // 다시 찍어 사진이 바뀌면 지난 파일은 쓰지 않는다
  return file && file.photo === photo ? file.file : null
}
