import type { Trail } from '../lib/data'
import { inviteUrl } from '../lib/invite'
import { useGame } from '../lib/store'
import { ShareButtons } from './ShareButtons'

/** 찍은 기념사진과 공유·저장·둘러보기 버튼 */
export function PhotoModal({ trail, photo, photoName }: { trail: Trail; photo: string; photoName: string }) {
  const lookAround = useGame((s) => s.lookAround)
  const { id, mountain, summit, summitElevation } = trail.data
  return (
    <div className="overlay">
      <div className="panel modal photo-modal">
        <div className="modal-brand">오르자 · 정상 기념사진</div>
        <img src={photo} alt="정상 기념사진" />
        <ShareButtons what="photo" image={photo} fileName={photoName} text={`${mountain} ${summit} ${summitElevation}m 완등! ⛰️🚩 같이 오르자! ${inviteUrl(id)}`}>
          <button className="btn" onClick={lookAround}>
            둘러보기
          </button>
        </ShareButtons>
      </div>
    </div>
  )
}
