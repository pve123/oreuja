import type { Trail } from '../lib/data'
import { shareInvite } from '../lib/invite'
import { LinkButton } from './LinkButton'

/**
 * 친구 부르기 버튼. 지금 코스로 바로 들어오는 링크를 공유창으로 보내거나 복사한다.
 * className 으로 자리마다 모양을 바꾼다 (폰 같이하기 시트는 큰 버튼, 컴퓨터 같이하기 패널은 글자 버튼)
 */
export function InviteButton({ trail, className }: { trail: Trail; className: string }) {
  return <LinkButton label="🔗 친구 부르기" className={className} send={() => shareInvite(trail.data)} />
}
