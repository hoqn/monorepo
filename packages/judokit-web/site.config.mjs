/**
 * 사이트 주소와 공개 여부를 한곳에서 정한다. 캐노니컬·Open Graph·사이트맵이 모두 이 값을 쓴다.
 *
 * - JUDOKIT_SITE_URL: 배포할 주소. 정하기 전까지는 예약된 예시 도메인(.example)을 쓴다.
 * - JUDOKIT_INDEX=1: 출시 때만 켠다. 꺼져 있으면 모든 페이지가 noindex이고 사이트맵도 만들지 않는다.
 */
export const SITE_URL = (process.env.JUDOKIT_SITE_URL ?? 'https://judokit.example').replace(/\/+$/, '');
export const INDEXABLE = process.env.JUDOKIT_INDEX === '1';
