import * as THREE from 'three'
import { AVATARS, type AvatarKind } from '../lib/avatars'
import { useGame } from '../lib/store'
import { ROAM_LIMIT } from './player/body'

/**
 * 개발 중에만 주소 뒤에 붙여 시작 상태를 바꾼다.
 * ?d=1700 중간 지점부터, ?o=12 등산로 옆으로 비킨 곳에서, ?avatar=duck 그 캐릭터로, ?photo 정상에 닿으면 기념사진까지 자동으로
 */
export function applyDevUrlOptions(trailLength: number) {
  if (!import.meta.env.DEV) return
  const params = new URLSearchParams(location.search)
  const game = useGame.getState()
  const startDistance = Number(params.get('d')) || 0
  if (startDistance) game.setDistance(Math.min(startDistance, trailLength))
  const avatar = params.get('avatar')
  if (avatar && AVATARS.some((a) => a.kind === avatar)) game.setAvatar(avatar as AvatarKind)
  const startOffset = Number(params.get('o')) || 0
  if (startOffset) game.setOffset(THREE.MathUtils.clamp(startOffset, -ROAM_LIMIT, ROAM_LIMIT))
  if (params.has('photo')) {
    const off = useGame.subscribe((s) => {
      if (s.mode === 'summit') {
        off()
        setTimeout(() => useGame.getState().takePhoto(trailLength), 500)
      }
    })
  }
}
