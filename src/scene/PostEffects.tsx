import { BrightnessContrast, EffectComposer, HueSaturation, SSAO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { IS_TOUCH } from '../lib/device'

/** 앰비언트 오클루전을 계산하는 해상도 비율. 그늘은 흐릿해서 절반으로 줄여도 티가 나지 않는데, 화면 크기 그대로면 GPU 시간의 약 40%를 쓴다 */
const AO_RESOLUTION = 0.5

/**
 * 화면 후처리. 잘 만든 게임처럼 물체가 땅·서로 닿는 곳에 그늘을 넣어(앰비언트 오클루전) 돌·계단·나무가 떠 보이지 않게 하고,
 * 톤 매핑한 뒤 색을 조금 다듬고 가장자리를 살짝 어둡게 한다. 톤 매핑은 렌더러 대신 후처리에서 한 번 한다 (App 의 Canvas 는 NoToneMapping).
 */
export function PostEffects() {
  // 색 보정은 톤 매핑 뒤(0~1 색)에서 한다. 앞에 두면 1을 넘는 밝은 HDR 색(햇빛 받은 노란 오리 등)에서 채도 계산이 깨져 새까맣게 된다
  const grade = (
    <>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={0.08} />
      <BrightnessContrast contrast={0.06} />
      <Vignette offset={0.3} darkness={0.45} />
    </>
  )
  // 폰·태블릿은 GPU 가 약해서 가장 무거운 앰비언트 오클루전(법선 버퍼까지 그린다)과 멀티샘플링을 뺀다
  if (IS_TOUCH) return <EffectComposer multisampling={0}>{grade}</EffectComposer>
  return (
    // SSAO 는 법선 버퍼가 필요하다. (N8AO 2.0.1 은 three 0.187 에서 렌더 타깃 오류가 나서 postprocessing 의 SSAO 를 쓴다)
    <EffectComposer multisampling={4} enableNormalPass resolutionScale={AO_RESOLUTION}>
      <SSAO
        samples={16}
        rings={4}
        radius={0.06}
        intensity={9}
        luminanceInfluence={0.5}
        // 거리는 m 단위로 잰다: 캐릭터 둘레 40m 안에서만 진하게, 0.5m 안쪽 틈에 그늘을 넣는다
        worldDistanceThreshold={40}
        worldDistanceFalloff={10}
        worldProximityThreshold={0.5}
        worldProximityFalloff={0.2}
      />
      {grade}
    </EffectComposer>
  )
}
