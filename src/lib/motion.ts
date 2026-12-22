/** 목표를 부드럽게 따라갈 때 이번 프레임에 다가갈 비율(0~1). rate 가 클수록 빨리 붙고, 프레임이 느려져도 움직임이 같다 */
export const easing = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/** from 방향에서 to 방향으로 도는 가장 짧은 각도(rad, -π~π) */
export const shortestTurn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
