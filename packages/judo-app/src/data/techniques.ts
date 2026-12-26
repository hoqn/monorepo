import type { Technique, TechniqueCategory, TechniqueGroup } from '../types';

/**
 * 통합 기술 DB (49개).
 *
 * judo 사전 앱(46개: 영상·분류 8종·설명·isCore·누르기 탈출 영상·금지 여부)과
 * judo-log(30개: 별칭·표준 단계·흔한 실수)를 합쳤다. 27개가 겹치고, judo에만 19개,
 * judo-log에만 3개(밭다리걸기·발뒤축걸기·삼각조르기)가 있다. 각 항목 위의 「출처」 주석이 그 구분이다.
 *
 * ID는 judo 사전 앱의 체계(강도관 로마자, 소문자-하이픈)를 따른다. 옛 judo 주소
 * `#/techniques/:id`를 그대로 넘길 수 있어서다. judo-log의 옛 ID는 `technique-id-map.ts`가
 * 새 ID로 옮기고, 저장 데이터 마이그레이션(`lib/migrate.ts`)이 그 표를 쓴다.
 *
 * 병합 규칙
 * - 한국어 명칭·한자·일본어 발음·별칭·표준 단계·흔한 실수: judo-log 값 (기획서 부록 대조표가 출처)
 * - 로마자·영어·분류·설명·영상: judo 값
 * - 두 앱의 한국어 명칭이 다르면 judo-log 값을 주 표기로 두고 다른 쪽을 별칭에 넣고 `nameNote`를 단다
 * - judo에만 있는 기술의 `jp`(일본어 발음 한글 표기)는 로마자를 judo-log 표기 관례대로 옮긴 것이다
 *
 * 표준 단계·흔한 실수는 「표준 설명은 공신력 있는 출처 기반으로만」 원칙에 따라
 * 사람이 직접 확인한 9개 기술에만 있다. 나머지는 비워 둔다. 지어내지 않는다.
 *
 * 데아시바라이(出足払)는 국내 공식 명칭이 자료마다 갈린다(HANDOFF 10장). judo 사전 앱이
 * 이미 영상과 함께 싣고 있어서 기술 자체는 잃지 않도록 넣었지만, 이름에 `nameNote`를 달아 두었다.
 * 모두걸기(送足払, 오쿠리아시바라이)와는 다른 기술이다. 서로의 별칭에 넣지 말 것.
 */
export const TECHNIQUES: Technique[] = [
  // ── te-waza ──
  {
    // 출처: judo + judo-log
    id: 'seoi-nage',
    ko: '업어치기',
    kanji: '背負投',
    jp: '세오이나게',
    romaji: 'Seoi-nage',
    english: 'Shoulder throw',
    aliases: ['업어', '한판업어치기'],
    category: 'te-waza',
    description:
      '상대의 소매와 깃을 잡고 등을 상대의 가슴에 붙인 뒤, 앞으로 굽히며 어깨 너머로 메어 던지는 유도의 가장 상징적인 기술입니다.',
    videoId: 'zIq0xI0ogxk',
    isCore: true,
    steps: ['양손으로 당겨 상대를 앞으로', '몸을 돌려 등을 붙임', '무릎 굽혀 낮게 파고듦', '다리 펴며 앞으로 던짐'],
    mistakes: ['허리로만 들려고 함', '등이 완전히 안 붙음'],
  },
  {
    // 출처: judo + judo-log
    id: 'ippon-seoi-nage',
    ko: '한팔업어치기',
    kanji: '一本背負投',
    jp: '이폰세오이나게',
    romaji: 'Ippon-seoi-nage',
    english: 'One-arm shoulder throw',
    aliases: ['한팔업어'],
    category: 'te-waza',
    description: '깃을 잡지 않고 한쪽 팔로만 상대의 팔을 감싸 안아 어깨에 메고 던지는 업어치기의 변형 기술입니다.',
    videoId: 'FQnOlCxo4oI',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'tai-otoshi',
    ko: '빗당겨치기',
    kanji: '体落',
    jp: '타이오토시',
    romaji: 'Tai-otoshi',
    english: 'Body drop',
    aliases: ['타이오토시'],
    category: 'te-waza',
    description:
      '자신의 다리를 상대의 앞다리 바깥쪽에 뻗어 걸어 두고, 손으로 소매와 깃을 당기면서 상대를 다리 너머로 넘어뜨리는 기술입니다.',
    videoId: '4x6S3Q-Ktv8',
    isCore: true,
    steps: ['당겨 상대 중심을 앞으로', '몸을 돌리며 옆으로 비킴', '다리를 뻗어 걸림돌을 만듦', '손으로 비틀어 넘김'],
    mistakes: ['뻗은 다리에 체중이 실림', '손이 안 돌아감'],
  },
  {
    // 출처: judo + judo-log
    id: 'kata-guruma',
    ko: '어깨로메치기',
    kanji: '肩車',
    jp: '카타구루마',
    romaji: 'Kata-guruma',
    english: 'Shoulder wheel',
    aliases: [],
    category: 'te-waza',
    description:
      '상대의 다리 사이로 팔을 넣고 몸을 낮춰 상대를 어깨 위에 목마 태우듯 걸친 뒤, 그대로 돌려 앞으로 떨어뜨리는 기술입니다.',
    videoId: 'cnHRhSy8yi4',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'seoi-otoshi',
    ko: '업어떨어뜨리기',
    kanji: '背負落',
    jp: '세오이오토시',
    romaji: 'Seoi-otoshi',
    english: 'Shoulder drop',
    aliases: [],
    category: 'te-waza',
    description:
      '업어치기처럼 상대를 등에 업되, 들어 올려 던지는 대신 한쪽 다리를 뒤로 뻗어 그 다리 너머로 떨어뜨리는 기술입니다. 상대를 완전히 들어 올릴 힘이 부족할 때 쓰기 좋습니다.',
    videoId: 'vu1TMVNnq34',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'uki-otoshi',
    ko: '띄어치기',
    kanji: '浮落',
    jp: '우키오토시',
    romaji: 'Uki-otoshi',
    english: 'Floating drop',
    aliases: [],
    category: 'te-waza',
    description:
      '몸을 부딪치거나 다리를 걸지 않고, 오직 손의 당김과 상대의 무너진 중심만으로 앞으로 떨어뜨리는 기술입니다. 힘이 아니라 균형을 무너뜨리는 원리를 보여주는 대표적인 기술입니다.',
    videoId: '6H5tmncOY4Q',
    steps: [],
    mistakes: [],
  },

  // ── koshi-waza ──
  {
    // 출처: judo + judo-log
    id: 'uki-goshi',
    ko: '허리띄기',
    kanji: '浮腰',
    jp: '우키고시',
    romaji: 'Uki-goshi',
    english: 'Floating hip throw',
    aliases: ['허리띄우기'],
    category: 'koshi-waza',
    description:
      '허리를 상대의 몸에 가볍게 붙여 축으로 삼고, 상대를 완전히 들어 올리지 않은 채 허리 위로 돌려 넘기는 기술입니다. 강도관에서 허리기술을 처음 배울 때 가장 먼저 익히는 기본기입니다.',
    videoId: 'bPKwtB4lyOQ',
    isCore: true,
    steps: ['오른손을 상대 허리에 감음', '몸을 돌려 옆구리를 붙임', '허리로 살짝 띄움', '돌리며 앞으로 넘김'],
    mistakes: ['엉덩이가 덜 들어감', '당기는 손이 놀음'],
  },
  {
    // 출처: judo + judo-log
    id: 'o-goshi',
    ko: '허리껴치기',
    kanji: '大腰',
    jp: '오고시',
    romaji: 'O-goshi',
    english: 'Major hip throw',
    aliases: [],
    category: 'koshi-waza',
    description:
      '상대의 몸통을 팔로 감싸 안고 자신의 허리를 상대의 아랫배 앞에 깊숙이 넣은 뒤, 허리를 축으로 삼아 상대를 들어 돌려 던지는 가장 기본적인 허리기술입니다.',
    videoId: 'yhu1mfy2vJ4',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'koshi-guruma',
    ko: '허리돌리기',
    kanji: '腰車',
    jp: '코시구루마',
    romaji: 'Koshi-guruma',
    english: 'Hip wheel',
    aliases: [],
    category: 'koshi-waza',
    description:
      '깃을 잡던 손을 상대의 목 뒤로 돌려 감고, 허리를 상대의 허리보다 낮게 넣어 수레바퀴처럼 회전시키며 넘기는 기술입니다.',
    videoId: 'SU7Id6uVJ44',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'tsurikomi-goshi',
    ko: '허리채기',
    kanji: '釣込腰',
    jp: '츠리코미고시',
    romaji: 'Tsurikomi-goshi',
    english: 'Lift-pull hip throw',
    aliases: [],
    category: 'koshi-waza',
    description: '깃을 위로 끌어올리듯 당기면서 상대를 자신의 허리 위로 끌어 실은 뒤, 몸을 회전시켜 던지는 기술입니다.',
    videoId: 'McfzA0yRVt4',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'harai-goshi',
    ko: '허리후리기',
    kanji: '払腰',
    jp: '하라이고시',
    romaji: 'Harai-goshi',
    english: 'Hip sweep',
    aliases: ['허리후리'],
    category: 'koshi-waza',
    description:
      '허리로 상대를 들어 올린 상태에서, 자신의 다리로 상대의 다리를 빗자루로 쓸듯 크게 후려 넘기는 기술입니다.',
    videoId: 'qTo8HlAAkOo',
    isCore: true,
    steps: ['당겨서 상대를 앞으로', '허리를 깊게 넣음', '다리로 상대 허리·허벅지를 후림', '회전시켜 넘김'],
    mistakes: ['허리가 얕게 들어감', '다리만 후림'],
  },
  {
    // 출처: judo
    id: 'sode-tsurikomi-goshi',
    ko: '소매들어허리채기',
    kanji: '袖釣込腰',
    jp: '소데츠리코미고시',
    romaji: 'Sode-tsurikomi-goshi',
    english: 'Sleeve lift-pull hip throw',
    aliases: [],
    category: 'koshi-waza',
    description:
      '깃 대신 상대의 양쪽 소매를 잡고, 한쪽 팔을 높이 들어 올려 상대의 상체를 띄운 상태로 허리에 실어 던지는 기술입니다. 시합에서도 자주 나오는 변형 허리기술입니다.',
    videoId: 'QsmAxpmYLOI',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'hane-goshi',
    ko: '허리튀기',
    kanji: '跳腰',
    jp: '하네고시',
    romaji: 'Hane-goshi',
    english: 'Hip spring',
    aliases: [],
    category: 'koshi-waza',
    description:
      '허리를 넣으면서 한쪽 다리를 구부려 상대의 다리와 허리를 함께 튕겨 올리듯 들어 던지는 기술입니다. 허리후리기와 비슷해 보이지만 다리를 쓸어내지 않고 튕겨 올린다는 점이 다릅니다.',
    videoId: 'M9_7De6A1kk',
    steps: [],
    mistakes: [],
  },

  // ── ashi-waza ──
  {
    // 출처: judo
    id: 'de-ashi-harai',
    ko: '나오는발차기',
    kanji: '出足払',
    jp: '데아시바라이',
    romaji: 'De-ashi-harai',
    english: 'Advanced foot sweep',
    aliases: [],
    nameNote:
      '국내 공식 명칭이 자료마다 달라요. 도장에서 부르는 이름을 사범님께 확인해 보세요. 모두걸기와는 다른 기술이에요.',
    category: 'ashi-waza',
    description:
      '상대가 발을 내딛어 체중이 실리기 직전인 발목을, 자신의 발바닥으로 타이밍을 맞춰 쓸어 넘기는 기술입니다.',
    videoId: '4BUUvqxi_Kk',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'hiza-guruma',
    ko: '무릎대돌리기',
    kanji: '膝車',
    jp: '히자구루마',
    romaji: 'Hiza-guruma',
    english: 'Knee wheel',
    aliases: [],
    category: 'ashi-waza',
    description:
      '발바닥을 상대의 무릎 옆에 대어 축을 만들고, 손으로 당기는 힘과 맞춰 상대를 그 축 너머로 회전시켜 넘어뜨리는 기술입니다.',
    videoId: 'JPJx9-oAVns',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'sasae-tsurikomi-ashi',
    ko: '발목받치기',
    kanji: '支釣込足',
    jp: '사사에츠리코미아시',
    romaji: 'Sasae-tsurikomi-ashi',
    english: 'Propping drawing ankle throw',
    aliases: ['사사에'],
    category: 'ashi-waza',
    description:
      '발바닥을 상대의 발목 앞에 받쳐 축을 만들고, 손으로 끌어올리듯 당겨 그 축 너머로 앞으로 넘어뜨리는 기술입니다. 무릎대돌리기와 원리는 같고 받치는 위치가 무릎이 아니라 발목이라는 점이 다릅니다.',
    videoId: '699i--pvYmE',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'o-soto-gari',
    ko: '밭다리후리기',
    kanji: '大外刈',
    jp: '오소토가리',
    romaji: 'O-soto-gari',
    english: 'Major outer reap',
    aliases: ['밭다리', '바깥다리후리기'],
    category: 'ashi-waza',
    description:
      '상대의 몸을 뒤로 무너뜨린 뒤, 자신의 다리를 크게 휘둘러 상대의 다리 바깥쪽을 베듯이 걸어 뒤로 넘기는 가장 대표적인 발기술입니다.',
    videoId: 'c-A_nP7mKAc',
    isCore: true,
    steps: [
      '오른손으로 당겨 상대 체중을 오른발에',
      '왼발을 상대 오른발 옆에 디딤',
      '오른다리를 크게 후려',
      '상체를 눌러 넘김',
    ],
    mistakes: ['미는 힘이 아래로 감', '지지발이 너무 멂'],
  },
  {
    // 출처: judo + judo-log
    id: 'o-uchi-gari',
    ko: '안다리후리기',
    kanji: '大内刈',
    jp: '오우치가리',
    romaji: 'O-uchi-gari',
    english: 'Major inner reap',
    aliases: ['안다리'],
    category: 'ashi-waza',
    description: '자신의 다리를 상대의 다리 안쪽으로 넣어, 상대의 다리를 걸어 뒤쪽으로 크게 후려 넘기는 기술입니다.',
    videoId: '0itJFhV9pDQ',
    isCore: true,
    steps: [
      '오른발을 상대 두 발 사이로',
      '왼손으로 당겨 체중을 뒤로',
      '오른다리로 안쪽 오금을 후려',
      '뒤로 눕히듯 밀어 넘김',
    ],
    mistakes: ['체중 실린 다리를 걸어서 안 걸림', '상체가 같이 안 따라감'],
  },
  {
    // 출처: judo + judo-log
    id: 'ko-soto-gari',
    ko: '발뒤축후리기',
    kanji: '小外刈',
    jp: '코소토가리',
    romaji: 'Ko-soto-gari',
    english: 'Minor outer reap',
    aliases: [],
    category: 'ashi-waza',
    description: '상대의 뒤꿈치 뒤쪽을 자신의 발바닥으로 짧고 빠르게 걸어 뒤로 넘어뜨리는 기술입니다.',
    videoId: 'jeQ541ScLB4',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'ko-uchi-gari',
    ko: '안뒤축후리기',
    kanji: '小内刈',
    jp: '코우치가리',
    romaji: 'Ko-uchi-gari',
    english: 'Minor inner reap',
    aliases: ['코우치'],
    category: 'ashi-waza',
    description:
      '자신의 발바닥으로 상대의 안쪽 발뒤꿈치를 짧게 걷어내 뒤로 무너뜨리는 기술입니다. 안다리후리기와 짝을 이뤄, 둘을 번갈아 걸며 상대를 흔드는 연계로 자주 쓰입니다.',
    videoId: '3Jb3tZvr9Ng',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'okuri-ashi-harai',
    ko: '모두걸기',
    kanji: '送足払',
    jp: '오쿠리아시바라이',
    romaji: 'Okuri-ashi-harai',
    english: 'Sliding foot sweep',
    aliases: ['아시바라이'],
    category: 'ashi-waza',
    description:
      '상대가 옆으로 발을 모으며 움직이는 순간, 두 발이 모이는 타이밍에 맞춰 발바닥으로 양발을 한꺼번에 쓸어 넘기는 기술입니다. 힘보다 타이밍이 전부인 기술입니다.',
    videoId: 'nw1ZdRjrdRI',
    steps: [
      '상대 옆걸음에 맞춰 따라감',
      '두 발이 모이는 순간을 노림',
      '발바닥으로 두 발을 함께 쓸어냄',
      '손으로 상체를 옆으로 흘림',
    ],
    mistakes: ['한 발에만 걸림', '타이밍이 반 박자 빠름'],
  },
  {
    // 출처: judo + judo-log
    id: 'uchi-mata',
    ko: '허벅다리걸기',
    kanji: '内股',
    jp: '우치마타',
    romaji: 'Uchi-mata',
    english: 'Inner thigh throw',
    aliases: ['허벅다리후리기', '허벅다리'],
    category: 'ashi-waza',
    description: '자신의 다리를 상대의 다리 사이 깊숙이 넣어 안쪽 허벅지를 감아올리듯 후려 던지는 기술입니다.',
    videoId: 'iUpSu5J-bgw',
    isCore: true,
    steps: ['상대를 앞으로 당겨 띄움', '몸을 돌려 등을 붙임', '다리를 상대 안쪽 허벅지로', '차올리며 앞으로 넘김'],
    mistakes: ['상대 중심이 안 뜬 채로 참', '지지발이 흔들림'],
  },
  {
    // 출처: judo-log
    id: 'o-soto-otoshi',
    ko: '밭다리걸기',
    kanji: '大外落',
    jp: '오소토오토시',
    romaji: 'O-soto-otoshi',
    english: 'Major outer drop',
    aliases: [],
    category: 'ashi-waza',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo-log
    id: 'ko-soto-gake',
    ko: '발뒤축걸기',
    kanji: '小外掛',
    jp: '코소토가케',
    romaji: 'Ko-soto-gake',
    english: 'Minor outer hook',
    aliases: [],
    category: 'ashi-waza',
    steps: [],
    mistakes: [],
  },

  // ── ma-sutemi-waza ──
  {
    // 출처: judo
    id: 'tomoe-nage',
    ko: '배대뒤치기',
    kanji: '巴投',
    jp: '토모에나게',
    romaji: 'Tomoe-nage',
    english: 'Circle throw',
    aliases: [],
    category: 'ma-sutemi-waza',
    description:
      '스스로 등을 대고 바닥에 누우면서, 발바닥으로 상대의 아랫배를 받쳐 그 힘으로 상대를 머리 위로 넘겨 던지는 기술입니다.',
    videoId: '880WbHvHv6A',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ura-nage',
    ko: '누우면서던지기',
    kanji: '裏投',
    jp: '우라나게',
    romaji: 'Ura-nage',
    english: 'Rear throw',
    aliases: [],
    category: 'ma-sutemi-waza',
    description:
      '상대의 몸통을 뒤에서 끌어안아 들어 올린 뒤, 자신도 함께 뒤로 몸을 젖히며 상대를 등 뒤로 떨어뜨리는 기술입니다.',
    videoId: 'Fgi9b8DJ5sQ',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'sumi-gaeshi',
    ko: '안오금띄기',
    kanji: '隅返',
    jp: '스미가에시',
    romaji: 'Sumi-gaeshi',
    english: 'Corner reversal',
    aliases: [],
    category: 'ma-sutemi-waza',
    description:
      '상대를 앞으로 끌어당기며 자신은 뒤로 누우면서, 발등을 상대의 오금(무릎 뒤 오목한 곳)에 걸어 비스듬히 뒤로 넘겨 던지는 기술입니다.',
    videoId: '5VhduA5xkbA',
    steps: [],
    mistakes: [],
  },

  // ── yoko-sutemi-waza ──
  {
    // 출처: judo
    id: 'yoko-otoshi',
    ko: '옆으로떨어뜨리기',
    kanji: '横落',
    jp: '요코오토시',
    romaji: 'Yoko-otoshi',
    english: 'Side drop',
    aliases: [],
    category: 'yoko-sutemi-waza',
    description: '상대를 옆으로 무너뜨리며 자신의 몸도 옆으로 눕혀, 그 회전력으로 상대를 옆으로 떨어뜨리는 기술입니다.',
    videoId: 'MnNG67pF_a0',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'tani-otoshi',
    ko: '오금대떨어뜨리기',
    kanji: '谷落',
    jp: '타니오토시',
    romaji: 'Tani-otoshi',
    english: 'Valley drop',
    aliases: [],
    category: 'yoko-sutemi-waza',
    description:
      '자신의 다리를 상대의 다리 뒤에 곧게 뻗어 걸어 두고, 상대를 그 다리 너머 계곡으로 떨어뜨리듯 뒤로 넘기는 기술입니다.',
    videoId: '3b9Me3Fohpk',
    steps: [],
    mistakes: [],
  },

  // ── osaekomi-waza ──
  {
    // 출처: judo + judo-log
    id: 'kesa-gatame',
    ko: '곁누르기',
    kanji: '袈裟固',
    jp: '케사가타메',
    romaji: 'Kesa-gatame',
    english: 'Scarf hold',
    aliases: ['케사'],
    category: 'osaekomi-waza',
    description:
      '상대의 목과 한쪽 팔을 함께 감싸 안고, 승려의 가사(袈裟)를 두른 모습처럼 몸을 상대 옆구리에 밀착시켜 누르는 가장 기본적인 누르기 기술입니다.',
    videoId: 'NDaQuJOFBYk',
    escapeVideoId: '5_TS0YHdxcQ',
    isCore: true,
    steps: ['상대 옆에 앉음', '한 팔로 목을 감음', '상대 팔을 겨드랑이에 끼움', '다리를 앞뒤로 크게 벌려 버팀'],
    mistakes: ['다리가 모여 있어 뒤집힘', '가슴이 떠 있음'],
  },
  {
    // 출처: judo
    id: 'kuzure-kesa-gatame',
    ko: '고쳐곁누르기',
    kanji: '崩袈裟固',
    jp: '쿠즈레케사가타메',
    romaji: 'Kuzure-kesa-gatame',
    english: 'Modified scarf hold',
    aliases: [],
    category: 'osaekomi-waza',
    description:
      '곁누르기에서 상대의 목을 감던 팔을 대신 겨드랑이 아래로 넣어 어깨를 눌러 고정하는 변형입니다. 목을 감지 않아 더 안정적이라 실전에서 오히려 더 자주 쓰입니다.',
    videoId: 'Q2fb9jaoUFQ',
    escapeVideoId: '-zFQ6h4yKT4',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'kata-gatame',
    ko: '어깨누르기',
    kanji: '肩固',
    jp: '카타가타메',
    romaji: 'Kata-gatame',
    english: 'Shoulder hold',
    aliases: [],
    category: 'osaekomi-waza',
    description:
      '상대의 한쪽 팔을 자신의 목과 어깨 사이에 끼워 고정하고, 그 팔의 어깨 관절 자체를 눌러 움직임을 봉쇄하는 기술입니다.',
    videoId: 'zQR3IOXxO_Q',
    escapeVideoId: '7hP1-W2yovk',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'kami-shiho-gatame',
    ko: '위누르기',
    kanji: '上四方固',
    jp: '카미시호가타메',
    romaji: 'Kami-shiho-gatame',
    english: 'Upper four-quarter hold',
    aliases: [],
    category: 'osaekomi-waza',
    description:
      '상대의 머리 쪽에서 몸 전체로 상반신을 덮듯이 올라타, 양팔로 허리띠 부근을 감싸 잡고 누르는 기술입니다.',
    videoId: 'HFuMjOv0WN8',
    escapeVideoId: 'seGsXy9I4G8',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'yoko-shiho-gatame',
    ko: '가로누르기',
    kanji: '横四方固',
    jp: '요코시호가타메',
    romaji: 'Yoko-shiho-gatame',
    english: 'Side four-quarter hold',
    aliases: [],
    category: 'osaekomi-waza',
    description:
      '상대의 옆에서 몸을 가로질러 엎드리듯 올라타, 한 손은 목 아래로 다른 손은 다리 사이로 넣어 옷깃과 허리띠를 잡고 누르는 기술입니다.',
    videoId: 'TT7XJVSEQxA',
    escapeVideoId: 'yK_GSamSPko',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'tate-shiho-gatame',
    ko: '세로누르기',
    kanji: '縦四方固',
    jp: '타테시호가타메',
    romaji: 'Tate-shiho-gatame',
    english: 'Vertical four-quarter hold',
    aliases: [],
    category: 'osaekomi-waza',
    description:
      '상대의 몸통 위에 세로 방향으로 올라타 앉듯이 자세를 잡고, 양다리로 상대의 옆구리를 조이며 누르는 기술입니다.',
    videoId: '55-rFmBx53g',
    escapeVideoId: 'JMJBjnst_DA',
    steps: [],
    mistakes: [],
  },

  // ── shime-waza ──
  {
    // 출처: judo + judo-log
    id: 'nami-juji-jime',
    ko: '십자조르기',
    kanji: '並十字絞',
    jp: '나미주지지메',
    romaji: 'Nami-juji-jime',
    english: 'Normal cross choke',
    aliases: [],
    category: 'shime-waza',
    description:
      '양손 엄지를 상대의 옷깃 안쪽에 넣고 팔을 십자로 교차한 상태로 당겨, 좌우 경동맥을 함께 압박하는 가장 기본적인 조르기 기술입니다.',
    videoId: 'k2cHry9HByQ',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'hadaka-jime',
    ko: '맨손조르기',
    kanji: '裸絞',
    jp: '하다카지메',
    romaji: 'Hadaka-jime',
    english: 'Bare strangle',
    aliases: [],
    category: 'shime-waza',
    description:
      '옷깃을 잡지 않고 상대의 등 뒤에서 한쪽 팔로 목을 직접 감아 조르는 기술로, 격투기 종목에서도 널리 쓰입니다.',
    videoId: '9f0n8jez7iA',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'okuri-eri-jime',
    ko: '죽지걸어조르기',
    kanji: '送襟絞',
    jp: '오쿠리에리지메',
    romaji: 'Okuri-eri-jime',
    english: 'Sliding collar choke',
    aliases: ['안아조르기'],
    nameNote:
      '자료에 따라 「죽지걸어조르기」 또는 「안아조르기」로 불러요. 도장에서 부르는 이름을 사범님께 확인해 보세요.',
    category: 'shime-waza',
    description:
      '상대의 등 뒤에서 한 손은 반대쪽 옷깃 깊숙이, 다른 손은 같은 쪽 옷깃을 잡고 양손을 교대로 당겨 조르는 기술입니다.',
    videoId: 'EiqyoVcIAi8',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo-log
    id: 'sankaku-jime',
    ko: '삼각조르기',
    kanji: '三角絞',
    jp: '산카쿠지메',
    romaji: 'Sankaku-jime',
    english: 'Triangular strangle',
    aliases: ['삼각'],
    category: 'shime-waza',
    steps: [],
    mistakes: [],
  },

  // ── kansetsu-waza ──
  {
    // 출처: judo
    id: 'ude-garami',
    ko: '팔얽어비틀기',
    kanji: '腕緘',
    jp: '우데가라미',
    romaji: 'Ude-garami',
    english: 'Entangled armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description:
      '상대의 팔을 ㄱ자로 꺾은 상태에서 자신의 양팔로 상대의 손목과 팔을 얽어 감고, 그대로 비틀어 어깨와 팔꿈치를 압박하는 기술입니다.',
    videoId: 'AIlTvZb4RlE',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo + judo-log
    id: 'ude-hishigi-juji-gatame',
    ko: '팔가로누워꺾기',
    kanji: '腕挫十字固',
    jp: '우데히시기주지가타메',
    romaji: 'Ude-hishigi-juji-gatame',
    english: 'Cross armlock',
    aliases: ['주지가타메', '십자꺾기'],
    category: 'kansetsu-waza',
    description:
      '상대의 팔 하나를 두 다리 사이에 끼워 몸과 십자(十) 모양이 되게 눕고, 팔꿈치를 무릎 위에 얹은 채 허리를 들어 관절을 펴는 기술입니다. 꺾기 중 시합에서 가장 많이 나옵니다.',
    videoId: 'OWgSOlCuMXw',
    isCore: true,
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-ude-gatame',
    ko: '어깨대팔꿈치꺾기',
    kanji: '腕挫腕固',
    jp: '우데히시기우데가타메',
    romaji: 'Ude-hishigi-ude-gatame',
    english: 'Arm armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '상대의 뻗은 팔을 양손으로 붙잡아 자신의 어깨에 얹고, 팔꿈치를 지렛대처럼 눌러 펴는 기술입니다.',
    videoId: 'SBf0aTma1VI',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-hiza-gatame',
    ko: '무릎대팔꺾기',
    kanji: '腕挫膝固',
    jp: '우데히시기히자가타메',
    romaji: 'Ude-hishigi-hiza-gatame',
    english: 'Knee armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '상대의 팔을 겨드랑이에 낀 채 자신의 무릎을 팔꿈치 바깥쪽에 대고 눌러 관절을 꺾는 기술입니다.',
    videoId: 'H2HtAJdiJcE',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-waki-gatame',
    ko: '겨드랑이대팔꺾기',
    kanji: '腕挫腋固',
    jp: '우데히시기와키가타메',
    romaji: 'Ude-hishigi-waki-gatame',
    english: 'Armpit armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '상대의 팔을 자신의 겨드랑이에 단단히 끼워 고정한 뒤, 몸을 낮추며 팔꿈치를 눌러 펴는 기술입니다.',
    videoId: '8F5p1zuJRG0',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-hara-gatame',
    ko: '배대팔꺾기',
    kanji: '腕挫腹固',
    jp: '우데히시기하라가타메',
    romaji: 'Ude-hishigi-hara-gatame',
    english: 'Stomach armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '상대의 팔을 자신의 배에 대고 눌러 팔꿈치 관절을 펴는 기술입니다.',
    videoId: 'ZzEycg8R_9M',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-ashi-gatame',
    ko: '다리대팔꺾기',
    kanji: '腕挫脚固',
    jp: '우데히시기아시가타메',
    romaji: 'Ude-hishigi-ashi-gatame',
    english: 'Leg armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '다리로 상대의 팔을 눌러 팔꿈치 관절을 꺾는 기술입니다.',
    videoId: 'ClY7g_pX-4s',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-te-gatame',
    ko: '손대팔꺾기',
    kanji: '腕挫手固',
    jp: '우데히시기테가타메',
    romaji: 'Ude-hishigi-te-gatame',
    english: 'Hand armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '손으로 상대의 팔을 붙잡아 고정하고 팔꿈치를 눌러 펴는 기술입니다.',
    videoId: '6DnvhY0tQVM',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ude-hishigi-sankaku-gatame',
    ko: '삼각팔꺾기',
    kanji: '腕挫三角固',
    jp: '우데히시기산카쿠가타메',
    romaji: 'Ude-hishigi-sankaku-gatame',
    english: 'Triangular armlock',
    aliases: [],
    category: 'kansetsu-waza',
    description: '두 다리로 상대의 목과 한쪽 팔을 삼각형으로 감아 고정한 상태에서, 끼인 팔의 팔꿈치를 꺾는 기술입니다.',
    videoId: 'WefAmW4azhk',
    steps: [],
    mistakes: [],
  },
  {
    // 출처: judo
    id: 'ashi-garami',
    ko: '다리얽어비틀기',
    kanji: '足緘',
    jp: '아시가라미',
    romaji: 'Ashi-garami',
    english: 'Entangled leg lock',
    aliases: [],
    category: 'kansetsu-waza',
    description:
      '자신의 다리로 상대의 다리를 얽어 무릎 관절을 비트는 기술입니다. 무릎 부상 위험이 매우 커서 현재 시합에서는 금지돼 있고, 형(形)에만 남아 있습니다.',
    videoId: 'BWWb0GoAtZw',
    isForbidden: true,
    steps: [],
    mistakes: [],
  },
];

export const CATEGORY_ORDER: TechniqueCategory[] = [
  'te-waza',
  'koshi-waza',
  'ashi-waza',
  'ma-sutemi-waza',
  'yoko-sutemi-waza',
  'osaekomi-waza',
  'shime-waza',
  'kansetsu-waza',
];

/** 화면에 보이는 분류 이름. 한국어가 주(主)이고 일본어 분류명은 쓰지 않는다. */
export const CATEGORY_LABEL: Record<TechniqueCategory, string> = {
  'te-waza': '손기술',
  'koshi-waza': '허리기술',
  'ashi-waza': '발기술',
  'ma-sutemi-waza': '누워메치기 · 뒤',
  'yoko-sutemi-waza': '누워메치기 · 옆',
  'osaekomi-waza': '누르기',
  'shime-waza': '조르기',
  'kansetsu-waza': '꺾기',
};

export function groupOf(category: TechniqueCategory): TechniqueGroup {
  return category === 'osaekomi-waza' || category === 'shime-waza' || category === 'kansetsu-waza'
    ? '굳히기'
    : '메치기';
}

const BY_ID = new Map(TECHNIQUES.map((t) => [t.id, t]));

export function byId(id: string): Technique | undefined {
  return BY_ID.get(id);
}

/** 대소문자·하이픈·공백·가운뎃점을 지워 「osoto」로 「O-soto-gari」를 찾게 한다. */
export function normalizeForSearch(text: string): string {
  return text.toLowerCase().replace(/[\s\-·・]/g, '');
}

function namesOf(t: Technique): string[] {
  return [t.ko, t.jp, t.romaji, t.kanji, t.english ?? '', ...t.aliases];
}

/**
 * 한국어 정식명 · 별칭 · 일본어 · 로마자 · 한자(· 영어)를 전부 매칭한다.
 * 사범님이 뭐라고 부르든 찾아져야 하고, 한쪽만 물면 "내 기술이 앱에 없네" 하고 이탈한다.
 * 이름이 검색어로 시작하는 기술을 앞에 둔다.
 */
export function searchTechniques(query: string): Technique[] {
  const needle = normalizeForSearch(query);
  if (needle === '') return [];
  const hits = matchTechniques(needle);
  if (hits.length > 0) return hits;
  // 들리는 대로 사이시옷을 넣어 친 말(「안뒷축」)은 받침 ㅅ을 빼고 한 번 더(3차 써 보기 Z씨 결정 5)
  const withoutSiot = dropSiotBatchim(needle);
  return withoutSiot !== needle ? matchTechniques(withoutSiot) : [];
}

const JONG_SIOT = 19;

/** 받침 ㅅ을 뺀다: 「안뒷축」 → 「안뒤축」. 다른 받침과 글자는 그대로 */
export function dropSiotBatchim(text: string): string {
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00;
      return code >= 0 && code < 11172 && code % 28 === JONG_SIOT ? String.fromCharCode(ch.charCodeAt(0) - JONG_SIOT) : ch;
    })
    .join('');
}

function matchTechniques(needle: string): Technique[] {
  const scored: Array<{ t: Technique; score: number }> = [];
  TECHNIQUES.forEach((t) => {
    const names = namesOf(t)
      .map(normalizeForSearch)
      .filter((n) => n !== '');
    if (names.some((n) => n.startsWith(needle))) scored.push({ t, score: 0 });
    else if (names.some((n) => n.includes(needle))) scored.push({ t, score: 1 });
  });
  return scored.sort((a, b) => a.score - b.score).map((s) => s.t);
}

/** 빠른 기록에서 검색 전에 띄우는 입문 공통 기술 */
export const CORE_TECHNIQUES: Technique[] = TECHNIQUES.filter((t) => t.isCore === true);
