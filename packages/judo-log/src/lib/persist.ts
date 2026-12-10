/**
 * 브라우저에 이 앱의 저장소를 함부로 비우지 말아 달라고 요청한다(기획서 리스크 표 「기기 데이터 유실」).
 * 받아들일지는 브라우저가 정한다. 거절·미지원·예외 어느 쪽이든 앱은 그대로 돌아가고 화면에는 아무것도 알리지 않는다
 * (사용자가 할 수 있는 일이 없고, 유실 대비는 백업 파일이 맡는다).
 *
 * @returns 영구 저장이 켜져 있으면 true
 */
export async function requestPersistentStorage(
  nav: { storage?: Partial<Pick<StorageManager, 'persist' | 'persisted'>> } | undefined = globalThis.navigator,
): Promise<boolean> {
  try {
    const storage = nav?.storage;
    if (typeof storage?.persist !== 'function') return false;
    // 이미 받았으면 다시 묻지 않는다(Firefox는 요청할 때 권한 창을 띄운다).
    if ((await storage.persisted?.()) === true) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}
