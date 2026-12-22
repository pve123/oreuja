import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { verticalTextTexture } from '../../lib/canvas-texture'
import { HOLLOW_COLOR } from './blob-shape'
import { Blobs } from './Blobs'
import { Flagpole } from './Flagpole'

/** 봉우리 (수락산 도솔봉). 둥근 바위 무더기 앞에 검은 정상석을 세운다. 정상석 앞면에 봉우리 이름을 세로로 쓴다 */
export function Peak({ name, seed }: { name: string; seed: number }) {
  const label = useMemo(() => {
    // 이름이 여러 낱말이면 마지막 낱말만 쓴다
    const word = name.split(' ').pop() ?? name
    return verticalTextTexture(word, { height: 256, background: '#1d1d1f', ink: '#f2f2f2', fontPx: 44, firstY: 56, lineGap: 56, maxChars: 4 })
  }, [name])
  useEffect(() => () => label.dispose(), [label])
  return (
    <group>
      <Blobs
        seed={Math.round(seed) + 50}
        blobs={[
          { pos: [-1.5, 1.1, -0.6], scale: [1.9, 1.7, 1.7] },
          { pos: [1.7, 1.3, -0.4], scale: [1.5, 1.4, 1.4] },
          { pos: [1.85, 1.35, 0.85], scale: [1.2, 0.08, 0.3], color: HOLLOW_COLOR },
          { pos: [-1.7, 0.2, 1.3], scale: [1.3, 0.5, 0.9] },
          { pos: [1.2, 0.15, 1.9], scale: [0.5, 0.25, 0.4] },
        ]}
      />
      {name.includes('국기봉') ? (
        // 관음사 국기봉: 큰 바위 꼭대기에 태극기 게양대
        <group position={[-1.4, 2.5, -0.6]}>
          <Flagpole height={4.5} />
        </group>
      ) : (
        <PeakMarker label={label} />
      )}
    </group>
  )
}

/** 봉우리 앞 검은 정상석 */
function PeakMarker({ label }: { label: THREE.Texture }) {
  return (
    <group>
      <mesh position={[0.2, 0.06, 1.3]} receiveShadow>
        <boxGeometry args={[0.7, 0.12, 0.55]} />
        <meshStandardMaterial color="#cfc9be" roughness={0.9} />
      </mesh>
      <mesh position={[0.2, 0.67, 1.3]} castShadow>
        <boxGeometry args={[0.32, 1.1, 0.22]} />
        <meshStandardMaterial color="#1d1d1f" roughness={0.5} />
      </mesh>
      <mesh position={[0.2, 0.7, 1.412]}>
        <planeGeometry args={[0.26, 1]} />
        <meshStandardMaterial map={label} roughness={0.5} />
      </mesh>
    </group>
  )
}
