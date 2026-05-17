export const CRYPTO_NEWS_SLUG = 'crypto-news';
export const CRYPTO_RESEARCH_SLUG = 'crypto-research';

export enum ChannelTopic {
  FINANCE = 'FINANCE', // 금융: 암호화폐, 주식, 경제 등
  TECHNOLOGY = 'TECHNOLOGY', // 기술: IT, AI, 로봇 공학 등
  GAMING = 'GAMING', // 게임
  ENTERTAINMENT = 'ENTERTAINMENT', // 엔터테인먼트: 영화, 음악, 연예인 등
  SPORTS = 'SPORTS', // 스포츠
  BUSINESS = 'BUSINESS', // 비즈니스: 스타트업, 기업, 마케팅 등
  EDUCATION = 'EDUCATION', // 교육
  ART = 'ART', // 예술: 미술, 디자인, 사진 등
  LIFESTYLE = 'LIFESTYLE', // 라이프스타일: 패션, 여행, 음식 등
  HEALTH = 'HEALTH', // 건강
  SCIENCE = 'SCIENCE', // 과학
  HUMANITIES = 'HUMANITIES', // 인문학
}

export enum ChannelCategory {
  // ===== 금융 / 경제 / 크립토 =====
  CRYPTO = 'CRYPTO', // 암호화폐 / 온체인
  DEFI = 'DEFI', // 디파이
  NFT = 'NFT', // NFT
  RWA = 'RWA', // 실물자산 토큰화
  TRADING = 'TRADING', // 매매 / 트레이딩 전략
  STOCK = 'STOCK', // 주식
  REAL_ESTATE = 'REAL_ESTATE', // 부동산
  MACRO = 'MACRO', // 거시경제
  INVESTING = 'INVESTING', // 투자 일반

  // ===== 기술 =====
  AI = 'AI', // 인공지능
  AGENT = 'AGENT', // AI 에이전트
  BLOCKCHAIN = 'BLOCKCHAIN', // 블록체인 기술
  FRONTEND = 'FRONTEND', // 프론트엔드
  BACKEND = 'BACKEND', // 백엔드
  FULLSTACK = 'FULLSTACK', // 풀스택
  MOBILE = 'MOBILE', // 모바일
  DATA = 'DATA', // 데이터 / 분석
  SECURITY = 'SECURITY', // 보안
  INFRA = 'INFRA', // 클라우드 / 인프라
  DEVELOPMENT = 'DEVELOPMENT', // 개발 일반
  HARDWARE = 'HARDWARE', // 하드웨어 / IoT
  ELECTRONICS = 'ELECTRONICS', // 전자 공학 / 전자기기
  ROBOTICS = 'ROBOTICS', // 로봇 공학

  // ===== 비즈니스 =====
  STARTUP = 'STARTUP', // 스타트업
  FUNDING = 'FUNDING', // 자금 조달 / 펀딩
  MARKETING = 'MARKETING', // 마케팅
  PRODUCT = 'PRODUCT', // 제품 관리
  MANAGEMENT = 'MANAGEMENT', // 경영 / 리더십
  PLANNING = 'PLANNING', // 기획 / 전략
  CAREER = 'CAREER', // 커리어 / 이직
  COMMERCE = 'COMMERCE', // 상거래 / 이커머스
  LOGISTICS = 'LOGISTICS', // 물류 / 공급망
  CUSTOMER_SUPPORT = 'CUSTOMER_SUPPORT', // 고객 지원
  WEB3 = 'WEB3', // Web3
  SAAS = 'SAAS', // SaaS
  PLATFORM = 'PLATFORM', // 플랫폼

  // ===== 컨텐츠 성격 =====
  NEWS = 'NEWS', // 뉴스 / 시사
  RESEARCH = 'RESEARCH', // 분석 / 리서치
  REVIEW = 'REVIEW', // 리뷰 / 평가
  TUTORIAL = 'TUTORIAL', // 가이드 / 튜토리얼
  DOCUMENTATION = 'DOCUMENTATION', // 기술 문서 / 매뉴얼
  ADVERTISING = 'ADVERTISING', // 광고
  CONTENT_CREATION = 'CONTENT_CREATION', // 컨텐츠 제작 / 창작

  // ===== 게임 =====
  GAME = 'GAME', // 게임
  ESPORTS = 'ESPORTS', // e스포츠

  // ===== 엔터테인먼트 =====
  MOVIES = 'MOVIES', // 영화
  TV = 'TV', // TV 프로그램
  CELEBRITY = 'CELEBRITY', // 연예인 / 셀럽

  // ===== 스포츠 =====
  SOCCER = 'SOCCER', // 축구
  FOOTBALL = 'FOOTBALL', // 미식축구
  BASKETBALL = 'BASKETBALL', // 농구
  BASEBALL = 'BASEBALL', // 야구
  GOLF = 'GOLF', // 골프
  SPORTS = 'SPORTS', // 스포츠 일반

  // ===== 라이프 / 관심 분야 =====
  TRAVEL = 'TRAVEL', // 여행
  FOOD = 'FOOD', // 음식
  FITNESS = 'FITNESS', // 피트니스 / 운동
  FASHION = 'FASHION', // 패션
  BEAUTY = 'BEAUTY', // 뷰티
  CAR = 'CAR', // 자동차
  MOTORCYCLE = 'MOTORCYCLE', // 오토바이
  PET = 'PET', // 반려동물
  HOME = 'HOME', // 홈 / 인테리어
  FAMILY = 'FAMILY', // 가족 / 육아
  HEALTHCARE = 'HEALTHCARE', // 건강 / 의료
  COOKING = 'COOKING', // 요리
  GARDENING = 'GARDENING', // 원예
  COMICS = 'COMICS', // 만화 / 웹툰
  BOOKS = 'BOOKS', // 책 / 독서
  SELF_IMPROVEMENT = 'SELF_IMPROVEMENT', // 자기개발
  FAITH = 'FAITH', // 종교 / 신앙
  LIFESTYLE = 'LIFESTYLE', // 라이프스타일 일반

  // ===== 교육 =====
  LANGUAGE = 'LANGUAGE', // 언어 학습
  MATH = 'MATH', // 수학
  EDUCATION = 'EDUCATION', // 교육 일반
  COURSE = 'COURSE', // 강의

  // ===== 예술 =====
  DESIGN = 'DESIGN', // 디자인
  ILLUSTRATION = 'ILLUSTRATION', // 일러스트
  PHOTOGRAPHY = 'PHOTOGRAPHY', // 사진
  WRITING = 'WRITING', // 글쓰기 / 문학
  CARTOON = 'CARTOON', // 만화 / 웹툰
  VIDEO_CREATION = 'VIDEO_CREATION', // 영상 제작
  AI_CONTENT_CREATION = 'AI_CONTENT_CREATION', // AI를 활용한 컨텐츠 제작

  // ===== 음악 =====
  POP = 'POP', // 팝
  KPOP = 'KPOP', // 케이팝
  JPOP = 'JPOP', // 제이팝
  CLASSICAL = 'CLASSICAL', // 클래식
  MUSIC = 'MUSIC', // 음악 일반

  // ===== 인문 =====
  HISTORY = 'HISTORY', // 역사
  PHILOSOPHY = 'PHILOSOPHY', // 철학
  PSYCHOLOGY = 'PSYCHOLOGY', // 심리학
  SOCIOLOGY = 'SOCIOLOGY', // 사회학

  // ===== 과학 =====
  PHYSICS = 'PHYSICS', // 물리학
  BIOLOGY = 'BIOLOGY', // 생물학
  SPACE = 'SPACE', // 우주
  SCIENCE = 'SCIENCE', // 과학 일반

  // ===== 기타 =====
  MEME = 'MEME', // 밈 / 유행
  DIVINATION = 'DIVINATION', // 점술 / 운세
}

export const CHANNEL_TOPIC_CATEGORY_MAP: Record<ChannelTopic, ChannelCategory[]> = {
  [ChannelTopic.FINANCE]: [
    ChannelCategory.CRYPTO,
    ChannelCategory.DEFI,
    ChannelCategory.NFT,
    ChannelCategory.RWA,
    ChannelCategory.TRADING,
    ChannelCategory.STOCK,
    ChannelCategory.REAL_ESTATE,
    ChannelCategory.MACRO,
    ChannelCategory.INVESTING,
    ChannelCategory.RESEARCH,
    ChannelCategory.NEWS,
  ],

  [ChannelTopic.TECHNOLOGY]: [
    ChannelCategory.AI,
    ChannelCategory.AGENT,
    ChannelCategory.BLOCKCHAIN,
    ChannelCategory.FRONTEND,
    ChannelCategory.BACKEND,
    ChannelCategory.FULLSTACK,
    ChannelCategory.MOBILE,
    ChannelCategory.GAME,
    ChannelCategory.DATA,
    ChannelCategory.SECURITY,
    ChannelCategory.INFRA,
    ChannelCategory.DEVELOPMENT,
    ChannelCategory.HARDWARE,
    ChannelCategory.ELECTRONICS,
    ChannelCategory.ROBOTICS,
    ChannelCategory.DOCUMENTATION,
  ],

  [ChannelTopic.GAMING]: [
    ChannelCategory.GAME,
    ChannelCategory.ESPORTS,
    ChannelCategory.REVIEW,
    ChannelCategory.TUTORIAL,
    ChannelCategory.CONTENT_CREATION,
  ],

  [ChannelTopic.ENTERTAINMENT]: [
    ChannelCategory.MOVIES,
    ChannelCategory.TV,
    ChannelCategory.CELEBRITY,
    ChannelCategory.COMICS,
    ChannelCategory.MEME,
    ChannelCategory.MUSIC,
    ChannelCategory.ADVERTISING,
    ChannelCategory.NEWS,
    ChannelCategory.REVIEW,
  ],

  [ChannelTopic.SPORTS]: [
    ChannelCategory.SOCCER,
    ChannelCategory.FOOTBALL,
    ChannelCategory.BASKETBALL,
    ChannelCategory.BASEBALL,
    ChannelCategory.GOLF,
    ChannelCategory.SPORTS,
    ChannelCategory.NEWS,
    ChannelCategory.REVIEW,
  ],

  [ChannelTopic.BUSINESS]: [
    ChannelCategory.STARTUP,
    ChannelCategory.FUNDING,
    ChannelCategory.MARKETING,
    ChannelCategory.PRODUCT,
    ChannelCategory.MANAGEMENT,
    ChannelCategory.PLANNING,
    ChannelCategory.CAREER,
    ChannelCategory.COMMERCE,
    ChannelCategory.LOGISTICS,
    ChannelCategory.PLATFORM,
    ChannelCategory.WEB3,
    ChannelCategory.AGENT,
    ChannelCategory.SAAS,
    ChannelCategory.CUSTOMER_SUPPORT,
    ChannelCategory.ADVERTISING,
  ],

  [ChannelTopic.EDUCATION]: [
    ChannelCategory.COURSE,
    ChannelCategory.LANGUAGE,
    ChannelCategory.MATH,
    ChannelCategory.EDUCATION,
    ChannelCategory.TUTORIAL,
    ChannelCategory.DOCUMENTATION,
    ChannelCategory.CONTENT_CREATION,
  ],

  [ChannelTopic.ART]: [
    ChannelCategory.DESIGN,
    ChannelCategory.ILLUSTRATION,
    ChannelCategory.PHOTOGRAPHY,
    ChannelCategory.WRITING,
    ChannelCategory.MUSIC,
    ChannelCategory.CARTOON,
    ChannelCategory.VIDEO_CREATION,
    ChannelCategory.AI_CONTENT_CREATION,
    ChannelCategory.CONTENT_CREATION,
  ],

  [ChannelTopic.LIFESTYLE]: [
    ChannelCategory.TRAVEL,
    ChannelCategory.FOOD,
    ChannelCategory.FASHION,
    ChannelCategory.BEAUTY,
    ChannelCategory.CAR,
    ChannelCategory.MOTORCYCLE,
    ChannelCategory.PET,
    ChannelCategory.HOME,
    ChannelCategory.FAMILY,
    ChannelCategory.COOKING,
    ChannelCategory.GARDENING,
    ChannelCategory.ELECTRONICS,
    ChannelCategory.SELF_IMPROVEMENT,
    ChannelCategory.FAITH,
    ChannelCategory.LIFESTYLE,
    ChannelCategory.REVIEW,
    ChannelCategory.CONTENT_CREATION,
  ],

  [ChannelTopic.HEALTH]: [
    ChannelCategory.FITNESS,
    ChannelCategory.HEALTHCARE,
    ChannelCategory.SELF_IMPROVEMENT,
    ChannelCategory.REVIEW,
  ],

  [ChannelTopic.SCIENCE]: [
    ChannelCategory.PHYSICS,
    ChannelCategory.BIOLOGY,
    ChannelCategory.SPACE,
    ChannelCategory.SCIENCE,
    ChannelCategory.DATA,
    ChannelCategory.RESEARCH,
  ],

  [ChannelTopic.HUMANITIES]: [
    ChannelCategory.HISTORY,
    ChannelCategory.PHILOSOPHY,
    ChannelCategory.PSYCHOLOGY,
    ChannelCategory.SOCIOLOGY,
    ChannelCategory.BOOKS,
    ChannelCategory.WRITING,
  ],
};
