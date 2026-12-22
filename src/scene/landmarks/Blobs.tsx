import { blobGeometry, ROCK_COLORS, type Blob } from './blob-shape'

/** 둥근 바위 여러 개. 바위마다 seed + 순번으로 울퉁불퉁한 모양이 다르다 */
export function Blobs({ blobs, seed }: { blobs: Blob[]; seed: number }) {
  return (
    <>
      {blobs.map((b, i) => (
        <mesh key={i} geometry={blobGeometry(seed + i, b.flatBottom, b.flatTop)} position={b.pos} scale={b.scale} rotation={b.rot ?? [0, 0, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={b.color ?? ROCK_COLORS[i % ROCK_COLORS.length]} roughness={0.95} />
        </mesh>
      ))}
    </>
  )
}
