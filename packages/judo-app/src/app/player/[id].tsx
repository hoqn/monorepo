import React from 'react';
import { TechniqueDetailView } from '@/app/technique/[id]';

/**
 * 미니 플레이어에서 이어볼 때의 기술 상세. `presentation: 'modal'`로 하단 막대에서 위로 올라오고,
 * 아래로 쓸어내리면(또는 헤더 `chevron-down`) 다시 미니 플레이어로 접힌다.
 * 홈 썸네일에서 여는 `technique/[id]`는 AppleZoom 푸시를 그대로 쓴다.
 */
export default function PlayerModalScreen() {
  return <TechniqueDetailView modalPresentation />;
}
