/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** 「도장 가는 날」 알림 서버(packages/judo-push) 주소. 없으면 알림 설정을 숨긴다 */
  readonly VITE_PUSH_API_URL?: string;
  /** VAPID 공개키(base64url). 없으면 알림 설정을 숨긴다 */
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}
