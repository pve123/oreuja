import { IS_IOS } from '../lib/device'
import { countShare } from '../lib/stats'
import { useShareFile } from './useShareFile'

/** 공유 창을 연다. 공유 창을 닫은 것(AbortError)은 그냥 둔다 */
function shareQuietly(data: ShareData) {
  navigator.share(data).catch(() => {})
}

/** 사진 공유·저장 버튼. what 은 통계에서 셀 사진 종류, children 은 같은 줄 끝에 놓는 버튼 */
export function ShareButtons({ what, image, fileName, text, children }: { what: 'photo' | 'stamps'; image: string; fileName: string; text: string; children: React.ReactNode }) {
  const file = useShareFile(image, fileName)
  const saveViaShare = IS_IOS && file !== null
  const share = (data: ShareData) => {
    countShare(what)
    shareQuietly(data)
  }
  return (
    <>
      <div className="actions">
        {/* 폰에서는 카카오톡·인스타그램 등으로 바로 보내는 공유가 주 버튼이고, 공유를 못 하는 컴퓨터에서는 저장이 주 버튼이다 */}
        {file && (
          <button className="btn primary" onClick={() => share({ files: [file], title: '오르자', text })}>
            사진 공유
          </button>
        )}
        {saveViaShare ? (
          // 아이폰: 내려받으면 파일 앱에 들어가므로 공유 창을 열어 「이미지 저장」으로 사진 앱에 넣게 한다.
          // 글을 같이 넘기면 공유 창에 「이미지 저장」이 빠지기도 해서 사진 파일만 넘긴다
          <button className="btn" onClick={() => share({ files: [file] })}>
            사진 저장
          </button>
        ) : (
          <a className={file ? 'btn' : 'btn primary'} href={image} download={fileName} onClick={() => countShare(what)}>
            사진 저장
          </a>
        )}
        {children}
      </div>
      {saveViaShare && <p className="photo-hint">공유 창에서 「이미지 저장」을 누르면 사진 앱에 들어가요.</p>}
    </>
  )
}
