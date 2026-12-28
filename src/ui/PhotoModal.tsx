import type { Trail } from '../lib/data'
import { IS_IOS } from '../lib/device'
import { inviteUrl } from '../lib/invite'
import { useGame } from '../lib/store'

/** 공유 창을 연다. 공유 창을 닫은 것(AbortError)은 그냥 둔다 */
function shareQuietly(data: ShareData) {
  navigator.share(data).catch(() => {})
}

/** 찍은 기념사진과 공유·저장·둘러보기 버튼 */
export function PhotoModal({ trail, photo, photoName, shareFile }: { trail: Trail; photo: string; photoName: string; shareFile: File | null }) {
  const lookAround = useGame((s) => s.lookAround)
  const saveViaShare = IS_IOS && shareFile !== null

  const share = () => {
    if (!shareFile) return
    const { mountain, summit, summitElevation } = trail.data
    shareQuietly({ files: [shareFile], title: '오르자', text: `${mountain} ${summit} ${summitElevation}m 완등! ⛰️🚩 같이 오르자! ${inviteUrl(trail.data.id)}` })
  }

  return (
    <div className="overlay">
      <div className="panel modal photo-modal">
        <div className="modal-brand">오르자 · 정상 기념사진</div>
        <img src={photo} alt="정상 기념사진" />
        <div className="actions">
          {/* 폰에서는 카카오톡·인스타그램 등으로 바로 보내는 공유가 주 버튼이고, 공유를 못 하는 컴퓨터에서는 저장이 주 버튼이다 */}
          {shareFile && (
            <button className="btn primary" onClick={share}>
              사진 공유
            </button>
          )}
          {saveViaShare ? (
            // 아이폰: 내려받으면 파일 앱에 들어가므로 공유 창을 열어 「이미지 저장」으로 사진 앱에 넣게 한다.
            // 글을 같이 넘기면 공유 창에 「이미지 저장」이 빠지기도 해서 사진 파일만 넘긴다
            <button className="btn" onClick={() => shareQuietly({ files: [shareFile] })}>
              사진 저장
            </button>
          ) : (
            <a className={shareFile ? 'btn' : 'btn primary'} href={photo} download={photoName}>
              사진 저장
            </a>
          )}
          <button className="btn" onClick={lookAround}>
            둘러보기
          </button>
        </div>
        {saveViaShare && <p className="photo-hint">공유 창에서 「이미지 저장」을 누르면 사진 앱에 들어가요.</p>}
      </div>
    </div>
  )
}
