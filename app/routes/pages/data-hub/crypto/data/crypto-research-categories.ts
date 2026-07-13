export enum CryptoResearchPostCategory {
  MARKET_SIGNAL = 'market-signal', // 가격/수급/변동성에서 관찰되는 시장 신호
  NEWS_IMPACT = 'news-impact', // 뉴스가 시장/프로토콜/자산에 주는 영향
  RISK_ASSESSMENT = 'risk-assessment', // 구조적 리스크, 보안, 유동성, 거버넌스 위험
  CATALYST_WATCH = 'catalyst-watch', // 앞으로 주목할 이벤트/마일스톤/일정
  NARRATIVE_ANALYSIS = 'narrative-analysis', // 시장 내러티브, 담론, 투자자 관심 변화
  POLICY_INSIGHT = 'policy-insight', // 규제/정책/법안/정부 움직임의 해석
  SECURITY_INSIGHT = 'security-insight', // 해킹, 취약점, 보안 인프라 분석
  ECOSYSTEM_SHIFT = 'ecosystem-shift', // 생태계 경쟁 구도나 자금/개발자 이동
  INFRASTRUCTURE_INSIGHT = 'infrastructure-insight', // 오라클, 브릿지, L2, 모듈러 등 인프라 관점
  INSTITUTIONAL_FLOW = 'institutional-flow', // ETF, 기관, 기업 수요, 자금 유입/유출
  ONCHAIN_INSIGHT = 'onchain-insight', // 온체인 데이터 기반 해석
  SENTIMENT_CHECK = 'sentiment-check', // 커뮤니티/시장 심리 변화 점검
  MACRO_CONTEXT = 'macro-context', // 금리, 달러, 유동성, 거시환경 맥락
  EXPLAINER = 'explainer', // 개념/사건/구조를 쉽게 설명하는 글
  MIXED_SIGNALS = 'mixed-signals', // 긍정/부정 신호가 충돌하는 상황
}

export enum CryptoMarketImpact {
  BULLISH = 'bullish',
  BEARISH = 'bearish',
  NEUTRAL = 'neutral',
}

export const CryptoResearchPostCategoryDefaultLabel = {
  en: 'Research',
  ko: '리서치',
  ja: 'リサーチ',
} as const;

export const CryptoResearchPostCategoryLabels = {
  [CryptoResearchPostCategory.MARKET_SIGNAL]: {
    en: 'Market Signal',
    ko: '마켓 신호',
    ja: 'マーケットシグナル',
  },
  [CryptoResearchPostCategory.NEWS_IMPACT]: {
    en: 'News Impact',
    ko: '뉴스 영향',
    ja: 'ニュース影響',
  },
  [CryptoResearchPostCategory.RISK_ASSESSMENT]: {
    en: 'Risk Assessment',
    ko: '리스크 평가',
    ja: 'リスク評価',
  },
  [CryptoResearchPostCategory.CATALYST_WATCH]: {
    en: 'Catalyst Watch',
    ko: '주요 이벤트',
    ja: '今後の材料',
  },
  [CryptoResearchPostCategory.NARRATIVE_ANALYSIS]: {
    en: 'Narrative Analysis',
    ko: '내러티브 분석',
    ja: 'ナレッジアナリシス',
  },
  [CryptoResearchPostCategory.POLICY_INSIGHT]: {
    en: 'Policy Insight',
    ko: '정책 분석',
    ja: 'ポリシー分析',
  },
  [CryptoResearchPostCategory.SECURITY_INSIGHT]: {
    en: 'Security Insight',
    ko: '보안 이슈',
    ja: 'セキュリティインサイト',
  },
  [CryptoResearchPostCategory.ECOSYSTEM_SHIFT]: {
    en: 'Ecosystem Shift',
    ko: '생태계 이동',
    ja: 'エコシステム移行',
  },
  [CryptoResearchPostCategory.INFRASTRUCTURE_INSIGHT]: {
    en: 'Infrastructure Insight',
    ko: '인프라 분석',
    ja: 'インフラ分析',
  },
  [CryptoResearchPostCategory.INSTITUTIONAL_FLOW]: {
    en: 'Institutional Flow',
    ko: '기관 수요',
    ja: '機関需要',
  },
  [CryptoResearchPostCategory.ONCHAIN_INSIGHT]: {
    en: 'Onchain Insight',
    ko: '온체인 인사이트',
    ja: 'オンチェーンインサイト',
  },
  [CryptoResearchPostCategory.SENTIMENT_CHECK]: {
    en: 'Sentiment Check',
    ko: '심리 분석',
    ja: 'センチメント分析',
  },
  [CryptoResearchPostCategory.MACRO_CONTEXT]: {
    en: 'Macro Context',
    ko: '거시경제 맥락',
    ja: 'マクロ経済コンテキスト',
  },
  [CryptoResearchPostCategory.EXPLAINER]: {
    en: 'Explainer',
    ko: '쉬운 설명',
    ja: '説明文',
  },
  [CryptoResearchPostCategory.MIXED_SIGNALS]: {
    en: 'Mixed Signals',
    ko: '혼합 신호',
    ja: '混合シグナル',
  },
} as const;
