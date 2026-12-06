import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { FUNDAMENTALS } from '../data/fundamentals';
import VideoPlayer from '../components/VideoPlayer';

interface BasicsProps {
  onBack: () => void;
}

/**
 * 기본기 (낙법·예법·기본 움직임). judo 사전 앱의 BasicsPage를 옮겼다.
 * 낙법은 글로 따라 하면 다치는 영역이라 앱은 영상과 순서만 보여 주고, 연습은 매트 위에서 한다.
 */
export default function Basics({ onBack }: BasicsProps) {
  return (
    <VStack gap={5}>
      <HStack>
        <Button label="기술" variant="ghost" size="lg" icon={<Icon icon="chevronLeft" />} onClick={onBack} />
      </HStack>

      <VStack gap={1}>
        <Heading level={1}>기본기</Heading>
        <Text type="supporting">
          던지기 전에 먼저 익히는 것들이에요. 낙법은 지도자와 함께 매트 위에서 익히고, 여기서는 순서를 확인해요.
        </Text>
      </VStack>

      {FUNDAMENTALS.map((item, index) => (
        <VStack key={item.id} gap={3}>
          {index > 0 ? <Divider /> : null}
          <VStack gap={1}>
            <Heading level={2}>{item.koreanName}</Heading>
            <Text type="supporting">
              {item.japaneseName !== undefined ? `${item.japaneseName} · ` : ''}
              {item.romaji}
            </Text>
          </VStack>
          <VideoPlayer videoId={item.videoId} title={`${item.koreanName} 시연 영상`} />
          <Text>{item.description}</Text>
          <List listStyle="decimal" hasDividers header={<Text type="label">영상에 나오는 순서</Text>}>
            {item.segments.map((seg) => (
              <ListItem key={seg.romaji} label={seg.koreanName} description={`${seg.romaji} · ${seg.note}`} />
            ))}
          </List>
          {item.tips !== undefined && item.tips.length > 0 ? (
            <List listStyle="disc" density="compact" header={<Text type="label">연습할 때 이것만은</Text>}>
              {item.tips.map((tip) => (
                <ListItem key={tip} label={tip} />
              ))}
            </List>
          ) : null}
        </VStack>
      ))}
    </VStack>
  );
}
