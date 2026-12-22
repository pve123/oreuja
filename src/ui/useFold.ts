import { useEffect, useState } from 'react'
import { IS_TOUCH } from '../lib/device'
import { readStored, writeStored } from '../lib/storage'

/** 패널마다 접었는지 기억하는 저장소 키 앞부분. 3 은 기본값을 바꿀 때 옛 기억을 버리려고 올린 판 번호다 */
const FOLD_KEY = 'hiking-metaverse:folded3:'

/** 코스·캐릭터 패널을 처음에 펼쳐 둘지. 폰·태블릿은 펼치면 3D 화면을 많이 가려 접어 둔다 */
export const OPEN_BY_DEFAULT = !IS_TOUCH

/** 코스 패널을 접어 두는 작은 컴퓨터 창. 이보다 작으면 펼친 코스 패널이 산과 캐릭터를 가린다 */
const SMALL_WINDOW = '(max-width: 1000px), (max-height: 700px)'

/** 미디어 쿼리가 맞는지. 창 크기가 바뀌면 다시 그린다 */
function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setMatch(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])
  return match
}

/** 패널을 접었는지. 패널마다 브라우저에 기억하고, 기억이 없으면 foldedByDefault 를 따른다 */
export function useFolded(name: string, foldedByDefault: boolean): [boolean, () => void] {
  const [folded, setFolded] = useState(() => {
    const saved = readStored(FOLD_KEY + name)
    return saved === null ? foldedByDefault : saved === '1'
  })
  const toggle = () =>
    setFolded((f) => {
      writeStored(FOLD_KEY + name, f ? '0' : '1')
      return !f
    })
  return [folded, toggle]
}

/**
 * 코스 패널을 접었는지. 컴퓨터에서는 펼쳐 두고, 폰에서는 3D 화면을 가리지 않게 접어 둔다 (이름만 보인다).
 * 컴퓨터라도 창이 작으면 접어 둔다. 작은 창에서 직접 펴거나 접은 것은 기억하지 않고, 앱을 연 동안 작은 창일 때만 따른다
 */
export function useCourseFold(): [boolean, () => void] {
  const [storedFold, toggleStoredFold] = useFolded('course', !OPEN_BY_DEFAULT)
  const smallWindow = useMediaQuery(SMALL_WINDOW) && !IS_TOUCH
  // 작은 창에서 직접 고른 값. 지금 창이 크면 쓰지 않고 저장해 둔 값(storedFold)을 따른다
  const [smallFold, setSmallFold] = useState<boolean | null>(null)
  const folded = smallWindow && smallFold !== null ? smallFold : smallWindow || storedFold
  const toggle = () => (smallWindow ? setSmallFold(!folded) : toggleStoredFold())
  return [folded, toggle]
}
