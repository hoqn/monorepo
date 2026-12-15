import { VStack } from '@astryxdesign/core/VStack';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Card } from '@astryxdesign/core/Card';
import StepList from '../components/StepList';
import { FUNDAMENTALS } from '../data/fundamentals';
import VideoPlayer from '../components/VideoPlayer';
import { fundamentalNames, segmentLine } from '../lib/name-display';

/**
 * 기본기 (낙법·예법·기본 움직임). judo 사전 앱의 BasicsPage를 옮겼다.
 * 낙법은 글로 따라 하면 다치는 영역이라 앱은 영상과 순서만 보여 주고, 연습은 매트 위에서 한다.
 */
export default function Basics() {
  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={1}>기본기</Heading>
        <Text color="secondary">
          던지기 전에 먼저 익히는 것들이에요. 낙법은 지도자와 함께 매트 위에서 익히고, 여기서는 순서를 확인해요.
        </Text>
      </VStack>

      {/* 낙법 하나 = 흰 카드 한 장, 카드 사이 24px(스펙 11 2-7) */}
      {FUNDAMENTALS.map((item) => (
        <Card key={item.id} elevation="low" padding={4}>
          <VStack gap={3}>
            <VStack gap={1}>
              <Heading level={2}>{item.koreanName}</Heading>
              {/* 상세 머리 줄과 같은 규칙: 한글 읽기만. 기초 데이터에는 없어 줄을 뺀다. 한자·로마자는 맨 아래 「다른 이름」(Z씨 결정) */}
              {fundamentalNames(item).reading !== null ? (
                <Text type="supporting">{fundamentalNames(item).reading}</Text>
              ) : null}
            </VStack>
            <VideoPlayer videoId={item.videoId} title={`${item.koreanName} 시연 영상`} />
            <Text>{item.description}</Text>
            <VStack gap={2}>
              <Text type="supporting" weight="semibold">
                영상에 나오는 순서
              </Text>
              <StepList
                gap={3}
                steps={item.segments.map((seg) => ({
                  key: seg.romaji,
                  label: seg.koreanName,
                  description: segmentLine(seg),
                }))}
              />
            </VStack>
            {item.tips !== undefined && item.tips.length > 0 ? (
              <List
                listStyle="disc"
                density="compact"
                header={
                  <Text type="supporting" weight="semibold">
                    연습할 때 이것만은
                  </Text>
                }
              >
                {item.tips.map((tip) => (
                  <ListItem key={tip} label={tip} />
                ))}
              </List>
            ) : null}
          </VStack>
        </Card>
      ))}

      <VStack gap={2}>
        <Text type="label">다른 이름</Text>
        <List density="compact">
          {FUNDAMENTALS.map((item) => (
            <ListItem key={item.id} label={item.koreanName} description={fundamentalNames(item).other} />
          ))}
        </List>
      </VStack>
    </VStack>
  );
}
