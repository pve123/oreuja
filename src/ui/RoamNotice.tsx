import { useGame } from '../lib/store'

/** 등산로에서 멀어질수록 화면 가장자리가 어두워지고, 경계에 가까우면 돌아가라는 안내가 뜬다 */
export function RoamNotice() {
  const roam = useGame((s) => s.roam)
  return (
    <>
      <div className="roam-vignette" style={{ opacity: roam }} aria-hidden />
      {roam >= 0.35 && (
        <div className="roam-hint" role="status">
          <span aria-hidden>🧭</span> 등산로에서 멀어지고 있어요. 길 쪽으로 돌아가요
        </div>
      )}
    </>
  )
}
