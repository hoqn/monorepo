// judo 사전 앱(packages/judo)에서 옮겨 온 용어 35개(뜻·낱말은 그대로, 2026-12-13 스펙 7-2로 문장 끝만 해요체)와 가이드 원문에서 온 용어 2개(쓰리테·히키테), 강도관 소개에서 온 용어 1개(강도관), IJF·강도관 분류 자료에서 온 용어 2개(아이요쓰·겐카요쓰), 국어사전에서 온 용어 2개(장심·오금), S씨 10차 써 보기 뒤 더한 용어 4개(받침점·몸쓰기·부딪치기·약속 연습, 출처는 각 항목 주석).
import type { Term } from './glossary-types';

export const TERMS: Term[] = [
  // 기본 장비·공간
  {
    id: 'dogi',
    term: '도복',
    japanese: '柔道着',
    romaji: 'judogi / dogi',
    category: 'basic',
    shortDefinition: '유도 수련과 시합에서 입는 두꺼운 전용 의복',
    longDefinition:
      '상의(우와기), 하의(즈본), 띠(오비)로 구성돼요. 상대가 옷을 잡아당기고 매치는 종목 특성상 일반 운동복보다 훨씬 두껍고 튼튼하게 만들어져요.',
  },
  {
    id: 'obi',
    term: '띠',
    japanese: '帯',
    romaji: 'obi',
    category: 'basic',
    shortDefinition: '도복 위에 매는 띠로, 색깔로 급수·단수를 나타냄',
    longDefinition:
      '흰띠부터 시작해 색띠를 거쳐 검은띠(단)로 올라가요. 색깔 체계는 단체마다 조금씩 다르지만, 국내 도장에서는 대체로 흰띠 → 노란띠 → 주황띠 → 초록띠 → 파란띠 → 보라띠 → 갈색띠 → 검은띠 순으로 사용해요.',
  },
  {
    id: 'tatami',
    term: '다다미',
    japanese: '畳',
    romaji: 'tatami',
    category: 'basic',
    shortDefinition: '유도 수련과 시합에 쓰이는 매트',
    longDefinition:
      '넘어지거나 던져질 때의 충격을 흡수하도록 만들어진 바닥재예요. 국제 시합에서는 보통 파란색과 흰색 매트로 시합 구역과 안전 구역을 구분해요.',
  },
  {
    id: 'dojang',
    term: '도장',
    japanese: '道場',
    romaji: 'dojo',
    category: 'basic',
    shortDefinition: '유도를 수련하는 공간',
    longDefinition:
      '단순한 체육관이 아니라 "도(道)를 닦는 장소"라는 의미가 담겨 있어요. 입장·퇴장 시 예를 갖추는 것이 관습이에요.',
  },
  // 강도관 공식 소개(https://www.kodokan.org/en/about-kodokan/, 2026-12-14 열어 봄)와 강도관 기술 이름 페이지
  // (가이드 출처 `kodokan-names`, 기술 이름·분류)에 있는 말만 옮겼다.
  {
    id: 'kodokan',
    term: '강도관',
    japanese: '講道館',
    romaji: 'Kodokan',
    category: 'basic',
    shortDefinition: '가노 지고로 사범이 1882년에 세운, 유도가 시작된 곳',
    longDefinition:
      '일본의 공익재단으로, 지금은 약 200개 나라·지역으로 퍼진 유도의 출발점이에요. 유도를 연구하고 가르치며, 기술 이름과 분류를 정해 둬요.',
  },
  // 예의범절
  {
    id: 'rei',
    term: '예',
    japanese: '礼',
    romaji: 'rei',
    category: 'etiquette',
    shortDefinition: '수련 시작과 끝, 상대와 마주할 때 하는 인사',
    longDefinition:
      '유도는 "예로 시작해 예로 끝난다(礼に始まり礼に終わる)"는 말이 있을 만큼 인사를 중요하게 여겨요. 도장에 들어서거나 매트에 오를 때, 상대와 겨루기 전후에 서서 인사(리츠레이)하는 것이 기본 예절이에요.',
  },
  {
    id: 'seiza',
    term: '정좌',
    japanese: '正座',
    romaji: 'seiza',
    category: 'etiquette',
    shortDefinition: '무릎을 꿇고 바르게 앉는 전통 좌법',
    longDefinition: '수련 시작 전후 정좌한 상태로 인사하는 경우가 많아요. 등을 곧게 펴고 무릎을 모아 앉아요.',
  },
  // 자세·잡기
  {
    id: 'shizentai',
    term: '자연체',
    japanese: '自然体',
    romaji: 'shizentai',
    category: 'stance-grip',
    shortDefinition: '몸에 힘을 빼고 자연스럽게 선 기본 자세',
    longDefinition:
      '발을 어깨너비로 벌리고 무릎을 살짝 굽힌, 어느 방향으로든 움직이기 편한 균형 잡힌 자세예요. 유도의 모든 동작이 시작되는 기본자세예요. 자연본체, 오른쪽 자연체, 왼쪽 자연체 세 가지로 나뉘어요.',
  },
  {
    // 2026-12-15 Z씨 결정: 자연체의 다른 이름이 아니라 자연체 세 가지 중 하나. 출처는 문부과학성
    // 「柔道指導の手引(二訂版)」 4장 1절(https://www.mext.go.jp/a_menu/sports/jyujitsu/07121717/001/004-1.pdf)
    id: 'shizen-hontai',
    term: '자연본체',
    japanese: '自然本体',
    romaji: 'shizen-hontai',
    category: 'stance-grip',
    shortDefinition: '자연체 가운데 두 발을 나란히 하고 바로 선 기본 자세',
    longDefinition:
      '두 발을 옆으로 나란히 한 발 길이쯤 벌리고, 체중을 두 발에 고르게 실어 무릎을 굽히지 않고 탄력 있게 선 자세예요. 여기서 오른발을 한 발 길이 앞으로 내디디면 오른쪽 자연체, 왼발을 내디디면 왼쪽 자연체예요.',
  },
  {
    id: 'jigotai',
    term: '자호체',
    japanese: '自護体',
    romaji: 'jigotai',
    category: 'stance-grip',
    shortDefinition: '무게중심을 낮춰 방어에 치중한 자세',
    longDefinition:
      '다리를 넓게 벌리고 무릎을 많이 굽혀 안정성을 높인 방어적 자세예요. 던지기가 어려워지는 대신 공격 전환은 느려져요.',
  },
  {
    id: 'kumikata',
    term: '잡기',
    japanese: '組手',
    romaji: 'kumi-kata',
    category: 'stance-grip',
    shortDefinition: '기술을 걸기 위해 상대의 도복을 잡는 방식',
    longDefinition:
      '보통 한 손은 상대의 소매(소데)를, 다른 손은 옷깃(에리)을 잡는 "소매-깃 잡기"가 기본형이에요. 어떻게 잡느냐에 따라 걸 수 있는 기술이 크게 달라져요.',
  },
  {
    id: 'sode-eri',
    term: '소매·깃',
    japanese: '袖・襟',
    romaji: 'sode / eri',
    category: 'stance-grip',
    // 「깃」은 한 글자라 이름 조각(두 글자 이상)으로는 찾지 않아 별칭으로 둔다(3차 써 보기 Z씨 결정 8). 「옆깃」처럼 앞에 한글이 붙으면 풀지 않는다
    aliases: ['깃'],
    shortDefinition: '도복에서 가장 많이 잡는 두 부위',
    longDefinition:
      '소매(소데)는 팔 부분, 깃(에리)은 목 주변 옷깃 부분이에요. 대부분의 기술 이름과 설명에서 기준점으로 등장해요.',
  },
  // 아래 둘은 기술 가이드 원문에 출처와 함께 있는 말만 옮겼다(`docs/content/technique-guides.md` 「용어」, 업어치기 요령 2번
  // 「쓰리테(깃 잡은 오른손)」, 발목받치기 「끌어당기는 손(왼손)」, 빗당겨치기 힘 줄 곳, 밭다리후리기 마무리).
  // 「자연본체」는 2026-12-15부터 자연체 아래 따로 된 용어다(Z씨 결정, 교본 4장).
  {
    id: 'tsurite',
    term: '깃 잡은 손',
    japanese: '釣り手',
    romaji: 'tsurite',
    category: 'stance-grip',
    shortDefinition: '맞잡았을 때 상대의 깃을 잡은 손',
    longDefinition:
      '오른쪽으로 맞잡으면 오른손이에요. 빗당겨치기에서는 깃 잡은 손을 들어 올리고 끌어당기는 손을 끌어내려, 두 손으로 상대를 넘겨요.',
  },
  {
    id: 'hikite',
    term: '끌어당기는 손',
    japanese: '引き手',
    romaji: 'hikite',
    category: 'stance-grip',
    shortDefinition: '맞잡았을 때 상대의 소매를 잡은 손',
    longDefinition: '오른쪽으로 맞잡으면 왼손이에요. 밭다리후리기에서는 던진 뒤에도 이 손을 놓지 않아요.',
  },
  // 「장심」(3차 써 보기 Z씨 결정 4, 2026-12-15): 표준국어대사전 장심3(掌心) 「손바닥이나 발바닥의 한가운데」
  // (https://stdict.korean.go.kr/search/searchResult.do?searchKeyword=장심, 2026-12-15 열어 봄). 가이드 원문은 발바닥 쪽만 쓴다.
  // 문부과학성 교본은 같은 곳을 土踏まず라고 적는다(technique-guides.md 5장 6번).
  // 읽는 법(쓰치후마즈)은 다른 줄처럼 로마자로 둔다(복습 흐름 8, 2026-12-16). 한글 표기는 `romajiToHangul`이 「쓰치후마즈」로 만든다
  {
    id: 'shoshin',
    term: '장심',
    japanese: '土踏まず',
    romaji: 'tsuchifumazu',
    category: 'stance-grip',
    shortDefinition: '손바닥이나 발바닥의 한가운데',
    longDefinition: '기술 설명에서는 발바닥의 한가운데를 말해요.',
  },
  // 「오금」(복습 흐름 8 PO 결정, 2026-12-16): 일반 국어 낱말이라 출처는 국어사전 정의.
  // 표준국어대사전 오금1 「1」 「무릎의 구부러지는 오목한 안쪽 부분」
  // (https://stdict.korean.go.kr/search/searchResult.do?searchKeyword=오금 → kdict.korean.go.kr, 2026-12-16 열어 봄).
  // 일본어 이름은 없다(유도 용어가 아니다). 표준 설명(안다리후리기 단계 등)과 가이드(밭다리후리기 「오금으로 오금을」)에서 밑줄로 풀린다
  {
    id: 'ogeum',
    term: '오금',
    category: 'stance-grip',
    shortDefinition: '무릎 뒤쪽 오목한 곳',
    longDefinition: '무릎이 구부러지는 쪽, 무릎 뒤의 오목한 자리예요.',
  },
  // 「받침점」(S씨 10차 써 보기 7, 2026-12-21): 무릎대돌리기·발목받치기·누르기 안전에 풀이 없이 나왔다.
  // 짧은 뜻은 우리말샘 받침점 「002」『물리』 「물체를 떠받치는 지렛대를 괸 고정된 점」
  // (https://opendict.korean.go.kr/search/searchResult?query=받침점, 2026-12-21 열어 봄. 표준국어대사전은 『건설』 뜻만 있다).
  // 긴 뜻은 IJF/Kodokan Classification of Judo(아래 아이요쓰와 같은 교재) 무릎대돌리기 「use this as a fulcrum around which
  // to throw him」, 발목받치기 「creating a pivot point」를 옮겼다. 일본어 이름은 없다(유도 용어가 아니다)
  {
    id: 'batchimjeom',
    term: '받침점',
    category: 'stance-grip',
    shortDefinition: '지렛대를 괴어 받치는, 움직이지 않는 점',
    longDefinition:
      '기술 설명에서는 내 발바닥을 댄 상대 무릎(무릎대돌리기)이나 발목(발목받치기)처럼, 상대 몸이 그 둘레로 돌아 넘어가는 곳을 말해요.',
  },
  // 「몸쓰기」(S씨 10차 써 보기 7): 体捌き(다이사바키). 뜻은 문부과학성 「柔道指導の手引(二訂版)」 4장
  // (https://www.mext.go.jp/a_menu/sports/jyujitsu/07121717/001/004-5.pdf, 2026-12-21 열어 봄) 「イ 体さばき」의
  // 「相手を不安定な姿勢にするため，自分の身体を前後左右に移動したり，方向を変えて相手を崩し，同時に，相手を投げるのに都合のよい
  // 体勢になること」, 기본 네 가지(前さばき·後ろさばき·前回りさばき·後ろ回りさばき), 右足前さばき 방법
  // 「右足を…右足の前方に左向きになるように畳に着き，左足はもとの右足の位置に着き，直角に左向きになるように方向を変えて」를 옮겼다.
  // IJF/Kodokan Classification의 Tai-sabaki·Mae-sabaki 풀이(90도, 직각으로 방향을 바꾼다)와도 같다.
  // 이름 「몸쓰기」는 가이드 원문이 써 온 말 그대로다(대한유도회 용어는 확인 못 함, unglossed-words.md)
  {
    id: 'tai-sabaki',
    term: '몸쓰기',
    japanese: '体捌き',
    romaji: 'tai-sabaki',
    category: 'stance-grip',
    shortDefinition: '몸을 옮기거나 방향을 바꿔 상대를 무너뜨리고 던지기 좋은 자세를 만드는 동작',
    longDefinition:
      '기본은 앞으로 몸쓰기, 뒤로 몸쓰기, 앞으로 돌아 몸쓰기, 뒤로 돌아 몸쓰기예요. 오른발 앞 몸쓰기는 오른발을 원래 자리보다 앞에 발끝이 왼쪽(안쪽)을 향하게 딛고, 왼발을 원래 오른발 자리로 옮겨 몸이 직각으로 왼쪽을 보게 바꾸는 거예요.',
  },
  // 「부딪치기」·「약속 연습」(S씨 10차 써 보기 7 뒤 가이드 전체 훑기): 흔한 실수·혼자 하는 연습에 풀이 없이 여러 번 나온다.
  // 뜻은 문부과학성 「柔道指導の手引(二訂版)」 5장(가이드 출처 `mext-tebiki-ch5`,
  // https://www.mext.go.jp/a_menu/sports/jyujitsu/07121717/001/005.pdf, 2026-12-21 열어 봄)의
  // 「１ かかり練習(打込み) 同じ技を繰り返し練習し，崩し，体さばき，かけ方，力の用い方などを身に付ける方法である。固定姿勢と移動しながらの方法がある」,
  // 「２ 約束練習 かかり練習(打込み)で習得した個々の技をさらに上達させるため，技や移動条件を互いに約束して練習する方法である。
  // 自由練習(乱取り)の前の段階として重要な練習法」을 옮겼다
  {
    id: 'uchikomi',
    term: '부딪치기',
    japanese: '打込み',
    romaji: 'uchikomi',
    category: 'technique-family',
    shortDefinition: '같은 기술을 되풀이해 걸며 몸에 익히는 연습',
    longDefinition:
      '무너뜨리기, 몸쓰기, 거는 법, 힘 쓰는 법을 몸에 익혀요. 서 있는 상대에게 거는 방법과 움직이면서 거는 방법이 있어요.',
  },
  {
    id: 'yakusoku-renshu',
    term: '약속 연습',
    japanese: '約束練習',
    romaji: 'yakusoku renshu',
    category: 'technique-family',
    shortDefinition: '걸 기술과 움직임을 서로 미리 정해 두고 하는 연습',
    longDefinition: '부딪치기로 익힌 기술을 더 늘리려고 해요. 자유연습 앞 단계예요.',
  },
  // 아래 둘은 IJF 아카데미 교재 「IJF/Kodokan Classification of Judo」(강도관 『New Japanese-English Dictionary of Judo』를 따름,
  // https://www.britishjudo.org.uk/wp-content/uploads/2025/06/IJF-Kodokan-Classification-of-Judo.pdf, 2026-12-14 열어 봄)의
  // Aiyotsu·Kenka-yotsu 풀이만 옮겼다. 「오른쪽 맞잡기」와 다르다는 줄은 출처 문장이 아니라 앱 글 안의 낱말을 가르는 앱 설명이다
  // (가이드·막는 법 원문의 「오른쪽 맞잡기(右組)」는 내가 오른손잡이식으로 잡는다는 뜻). 이름은 2026-12-14 Z씨 결정.
  {
    id: 'aiyotsu',
    term: '같은 쪽 맞잡기 (아이요쓰)',
    japanese: '相四つ',
    romaji: 'aiyotsu',
    category: 'stance-grip',
    aliases: ['아이요쓰'],
    shortDefinition: '두 사람이 같은 쪽(둘 다 오른쪽 또는 둘 다 왼쪽)으로 잡고 마주 선 상태',
    longDefinition:
      '앞으로 나온 쪽에 따라 오른쪽 아이요쓰, 왼쪽 아이요쓰라고 불러요. 기술 설명에 나오는 「오른쪽 맞잡기」는 내가 오른손잡이식으로 잡는다는 뜻이라 이것과 달라요.',
  },
  {
    id: 'kenka-yotsu',
    term: '엇잡기 (겐카요쓰)',
    japanese: '喧嘩四つ',
    romaji: 'kenka-yotsu',
    category: 'stance-grip',
    aliases: ['겐카요쓰'],
    shortDefinition: '한 사람은 오른쪽, 다른 사람은 왼쪽으로 잡아 서로 거울처럼 마주 선 상태',
    longDefinition: '두 사람이 잡는 쪽이 반대라, 마주 서면 서로 거울에 비친 모습이 돼요.',
  },
  {
    id: 'kuzushi',
    term: '무너뜨리기',
    japanese: '崩し',
    romaji: 'kuzushi',
    category: 'stance-grip',
    // 가이드 단계 머리말 「무너뜨리기(구즈시)」(3차 써 보기 Z씨 결정 4). 로마자 읽기로도 찾지만 이름 정보로 밝혀 둔다
    aliases: ['구즈시'],
    shortDefinition: '기술을 걸기 전, 상대의 균형을 무너뜨리는 동작',
    longDefinition:
      '"쿠즈시 → 츠쿠리(들어가기) → 카케(실행)"는 던지기 기술의 3단계로 불려요. 힘으로 미는 것이 아니라 상대가 스스로 중심을 잃도록 방향을 조절하는 것이 핵심이에요.',
  },
  {
    id: 'tsukuri-kake',
    term: '들어가기·실행',
    japanese: '作り・掛け',
    romaji: 'tsukuri / kake',
    category: 'stance-grip',
    // 가이드 단계 머리말 「짓기(쓰쿠리)」·「걸기(가케)」(2026-12-15 Z씨 결정). 「가케」는 두 글자라 로마자 읽기로는
    // 찾지 않아(MIN_READING) 별칭으로 둔다(3차 써 보기 Z씨 결정 4)
    aliases: ['짓기', '걸기', '가케'],
    shortDefinition: '무너뜨린 상대에게 몸을 넣고(츠쿠리) 기술을 완성하는(카케) 단계',
    longDefinition:
      '무너뜨리기로 상대의 균형이 흐트러진 순간, 자신의 몸과 다리를 상대의 몸 아래·옆으로 재빠르게 밀어 넣는 과정이 츠쿠리, 그 상태에서 실제로 던지는 마무리 동작이 카케예요.',
  },
  {
    id: 'tori-uke',
    term: '토리·우케',
    japanese: '取・受',
    romaji: 'tori / uke',
    category: 'stance-grip',
    shortDefinition: '기술을 거는 사람(토리)과 받는 사람(우케)',
    longDefinition:
      '기술 시범 영상이나 교본에서 두 사람의 역할을 구분할 때 쓰는 용어예요. 실전 겨루기에서는 두 사람 모두 토리이자 우케가 될 수 있어요.',
  },
  // 낙법
  {
    id: 'ukemi',
    term: '낙법',
    japanese: '受身',
    romaji: 'ukemi',
    category: 'ukemi',
    shortDefinition: '넘어질 때 부상을 막기 위해 안전하게 낙하하는 기술',
    longDefinition:
      '유도에서 던지기 기술보다 먼저, 가장 오래 배우는 기초 기술이에요. 손과 팔로 바닥을 쳐서 충격을 분산시키고, 머리가 바닥에 부딪히지 않도록 턱을 당기는 것이 공통 원칙이에요.',
  },
  {
    id: 'koho-ukemi',
    term: '후방낙법',
    japanese: '後方受身',
    romaji: 'koho ukemi',
    category: 'ukemi',
    shortDefinition: '뒤로 넘어질 때 사용하는 낙법',
    longDefinition:
      '등이 바닥에 닿는 순간 양팔로 크게 바닥을 쳐서 충격을 분산시키고, 뒤통수가 부딪히지 않도록 턱을 가슴 쪽으로 당겨요.',
  },
  {
    id: 'zenpo-ukemi',
    term: '전방낙법',
    japanese: '前方受身',
    romaji: 'zenpo ukemi',
    category: 'ukemi',
    // 가이드는 「앞낙법」(업어치기·허리껴치기 「스스로 앞낙법을 쳐요」)이라고 쓴다(S씨 10차 써 보기 7 뒤 훑기). 같은 낙법이다:
    // IJF/Kodokan Classification 「Mae-ukemi (forward breakfall) Breakfall taken to protect the body when thrown to the front」
    aliases: ['앞낙법'],
    shortDefinition: '앞으로 넘어질 때 양 팔뚝과 손으로 몸을 지지하는 낙법',
    longDefinition: '엎드리듯 넘어지며 양 팔뚝을 바닥에 대고 몸통과 얼굴이 직접 바닥에 닿지 않도록 버텨요.',
  },
  {
    id: 'yoko-ukemi',
    term: '측방낙법',
    japanese: '横方受身',
    romaji: 'yoko ukemi',
    category: 'ukemi',
    // 가이드는 「옆낙법」(밭다리후리기·무릎대돌리기·발목받치기)이라고 쓴다. 같은 낙법이다:
    // IJF/Kodokan Classification 「Yoko-ukemi (side breakfall) Breakfall taken to protect the body when thrown to the side」
    aliases: ['옆낙법'],
    shortDefinition: '옆으로 넘어질 때 사용하는 낙법',
    longDefinition: '넘어지는 쪽 팔을 몸통과 조금 떨어뜨려 바닥을 치면서, 등과 옆구리로 충격을 분산시켜요.',
  },
  {
    id: 'zenpo-kaiten-ukemi',
    term: '전방회전낙법',
    japanese: '前方回転受身',
    romaji: 'zenpo kaiten ukemi',
    category: 'ukemi',
    shortDefinition: '앞으로 구르며 충격을 흘려보내는 낙법',
    longDefinition:
      '한쪽 팔을 둥글게 만들어 대각선 방향으로 구르며 어깨-등-엉덩이 순서로 자연스럽게 바닥에 닿아요. 업어치기 등 앞으로 크게 던져지는 기술을 받을 때 주로 사용해요.',
  },
  // 기술 분류
  {
    id: 'nage-waza',
    term: '메치기 (던지기)',
    japanese: '投技',
    romaji: 'nage-waza',
    category: 'technique-family',
    shortDefinition: '서 있는 상태에서 상대를 던지는 기술의 총칭',
    longDefinition:
      '잡는 부위와 던지는 방향에 따라 손기술(테와자), 허리기술(코시와자), 발기술(아시와자), 누워메치기(스테미와자)로 나뉘어요.',
  },
  {
    id: 'katame-waza',
    term: '굳히기',
    japanese: '固技',
    romaji: 'katame-waza',
    category: 'technique-family',
    shortDefinition: '바닥에서 상대를 제압하는 기술의 총칭',
    longDefinition:
      '누르기(오사에코미와자), 조르기(시메와자), 꺾기(칸세츠와자) 세 가지로 나뉘어요. 던지기 이후 이어지는 연계 동작으로 자주 등장해요.',
  },
  {
    id: 'osaekomi-waza',
    term: '누르기',
    japanese: '抑込技',
    romaji: 'osaekomi-waza',
    category: 'technique-family',
    shortDefinition: '상대의 등을 바닥에 붙여 움직이지 못하게 하는 기술',
    longDefinition:
      '심판이 "오사에코미"를 선언한 뒤 정해진 시간(현재 국제 규정 기준 10초) 동안 자세가 유지되면 한판승이 선언돼요.',
  },
  {
    id: 'shime-waza',
    term: '조르기',
    japanese: '絞技',
    romaji: 'shime-waza',
    category: 'technique-family',
    shortDefinition: '옷깃이나 팔로 목을 압박해 항복을 받아내는 기술',
    longDefinition:
      '경동맥이나 기도를 압박하는 기술로, 상대가 손이나 발로 매트를 두드려 항복(참) 의사를 표하면 경기가 종료돼요.',
  },
  {
    id: 'kansetsu-waza',
    term: '꺾기',
    japanese: '関節技',
    romaji: 'kansetsu-waza',
    category: 'technique-family',
    shortDefinition: '관절을 본래 움직이지 않는 방향으로 꺾어 항복을 받아내는 기술',
    longDefinition:
      '현재 성인 국제 시합에서는 팔꿈치 관절기만 허용돼요. 부상 위험이 커서 초보자에게는 보통 나중에 가르쳐요.',
  },
  // 점수·경기 결과
  {
    id: 'ippon',
    term: '한판',
    japanese: '一本',
    romaji: 'ippon',
    category: 'scoring',
    shortDefinition: '경기를 즉시 끝내는 최고점',
    longDefinition:
      '상대를 상당한 힘과 속도로, 주로 등이 바닥에 닿도록 던지거나 굳히기로 일정 시간 제압하거나 조르기·꺾기로 항복을 받아내면 선언돼요. 한판이 나오면 경기는 그 즉시 종료돼요.',
  },
  {
    id: 'wazaari',
    term: '절반',
    japanese: '技有',
    romaji: 'waza-ari',
    category: 'scoring',
    shortDefinition: '한판에는 못 미치지만 그 다음으로 높은 기술 점수',
    longDefinition: '현재 국제 규정에서는 절반 2회가 나오면 한판승과 동일하게 처리돼요(절반-와자아리 규정).',
  },
  {
    id: 'shido',
    term: '지도',
    japanese: '指導',
    romaji: 'shido',
    category: 'scoring',
    shortDefinition: '소극적인 경기 운영이나 반칙에 주는 경고',
    longDefinition: '지도가 누적되면 상대에게 유리하게 작용하며, 4번째 지도(반칙패)를 받으면 그 즉시 패배해요.',
  },
  {
    id: 'hansoku-make',
    term: '반칙패',
    japanese: '反則負',
    romaji: 'hansoku-make',
    category: 'scoring',
    shortDefinition: '심각한 반칙이나 지도 누적으로 인한 즉시 패배',
    longDefinition: '위험한 기술 사용, 스포츠맨십 위반 등 중대한 반칙 시 곧바로 선언되기도 해요.',
  },
  {
    id: 'golden-score',
    term: '골든스코어',
    romaji: 'golden score',
    category: 'scoring',
    shortDefinition: '정규 시간 내 승부가 갈리지 않았을 때 진행하는 연장전',
    longDefinition: '먼저 점수를 얻거나 상대의 반칙패를 이끌어내는 선수가 즉시 승리하는 서든데스 방식이에요.',
  },
  // 심판 구호
  {
    id: 'hajime',
    term: '시작',
    japanese: '始め',
    romaji: 'hajime',
    category: 'referee-call',
    shortDefinition: '경기 시작을 알리는 주심의 구호',
    longDefinition: '경기 시작 또는 정지 후 재개 시 외쳐요.',
  },
  {
    id: 'matte',
    term: '그만',
    japanese: '待て',
    romaji: 'matte',
    category: 'referee-call',
    shortDefinition: '경기를 일시 정지시키는 구호',
    longDefinition: '두 선수는 즉시 동작을 멈추고 심판의 다음 지시를 기다려야 해요.',
  },
  {
    id: 'sonomama',
    term: '그대로',
    japanese: 'そのまま',
    romaji: 'sonomama',
    category: 'referee-call',
    shortDefinition: '자세를 그대로 유지시키는 구호',
    longDefinition:
      '주로 위험 상황을 점검하거나 판정을 확인할 때 사용하며, 이어서 "요시(계속)" 구호로 경기를 재개해요.',
  },
  {
    id: 'sore-made',
    term: '소레마데',
    japanese: 'それまで',
    romaji: 'sore-made',
    category: 'referee-call',
    shortDefinition: '경기 종료를 알리는 구호',
    longDefinition: '한판, 반칙패, 시간 종료 등으로 승부가 결정되었을 때 외쳐요.',
  },
  // 급수·단수
  {
    id: 'kyu-dan',
    term: '급·단',
    japanese: '級・段',
    romaji: 'kyu / dan',
    category: 'rank',
    shortDefinition: '유도의 실력 등급 체계',
    longDefinition:
      '초보자는 급수(보통 숫자가 클수록 초보, 1급이 유단자 직전)부터 시작해 색띠를 매다가, 일정 실력에 도달하면 검은띠와 함께 단수(초단부터 시작해 숫자가 커질수록 고단자)를 받아요.',
  },
  {
    id: 'randori',
    term: '자유연습',
    japanese: '乱取り',
    romaji: 'randori',
    category: 'technique-family',
    shortDefinition: '정해진 시나리오 없이 자유롭게 기술을 겨루는 연습',
    longDefinition:
      '약속된 순서로 기술을 연습하는 "가타(형)"와 달리, 실전처럼 서로 공방을 주고받으며 배운 기술을 실제로 적용해보는 연습 방식이에요.',
  },
  {
    id: 'kata',
    term: '형',
    japanese: '形',
    romaji: 'kata',
    category: 'technique-family',
    shortDefinition: '정해진 순서와 동작으로 기술의 원리를 익히는 수련법',
    longDefinition:
      '실전 겨루기(자유연습)와 달리 두 사람이 미리 정해진 역할과 순서에 따라 기술을 시연하며, 기본 원리와 형태를 정확히 익히는 데 초점을 둬요.',
  },
];
