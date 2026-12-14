import { useEffect, useId } from 'react';

/**
 * 「저장하지 않은 입력이 있다」 등록처(2026-12-14 Z씨 결정, 서비스 워커 후속). 판단은 여기 한 곳이다.
 * 빠른 기록은 도장에서 30초 안에 하는 일이라 메시지를 보러 앱을 잠깐 내렸다 오는 일이 잦다. 이 표시가 켜져 있는 동안에는
 * 앱이 뒤로 가도(hidden) 새 버전으로 바꾸지 않고 기다린다(`lib/sw-update.ts`).
 *
 * 화면은 `useUnsavedInput(조건)`으로 켜고, 조건이 풀리거나 화면이 내려가면 저절로 꺼진다(닫기·저장·취소).
 * 꺼지지 않아 영영 못 바꾸는 일은 없다: 앱을 새로 열 때(손대기 전)는 이 표시와 상관없이 바로 바뀐다.
 */
const holders = new Set<string>();

export function hasUnsavedInput(): boolean {
  return holders.size > 0;
}

/** 켜고 끄기. 화면에서는 `useUnsavedInput`을 쓴다 */
export function setUnsavedInput(key: string, isOn: boolean): void {
  if (isOn) holders.add(key);
  else holders.delete(key);
}

/** `isActive`인 동안 「저장하지 않은 입력이 있다」를 켠다 */
export function useUnsavedInput(isActive: boolean): void {
  const key = useId();
  useEffect(() => {
    if (!isActive) return undefined;
    setUnsavedInput(key, true);
    return () => setUnsavedInput(key, false);
  }, [key, isActive]);
}
