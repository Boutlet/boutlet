const en = {
  use: 'Run service',
  method: 'How to use',
  trial: 'Free trial',
  pass: 'Purchased pass',
  left: (n: number) => `${n} remaining`,
  owned: (n: string) => `${n} available`,
  runFree: 'Run with free trial',
  runPaid: 'Use one pass',
  select: 'Select how to run',
  purchase: 'Get a pass',
  login: 'Sign in',
  progress: 'View run',
  noCredit: 'No uses available',
  changed: 'Availability has changed. Check your balance and choose how to run again.',
  active: 'A run is already in progress. You can open it in your recent activity.',
};
const ko: typeof en = {
  use: '서비스 실행',
  method: '이용 방식',
  trial: '무료 체험',
  pass: '보유 이용권',
  left: (n) => `${n}회 남음`,
  owned: (n) => `${n}회 보유`,
  runFree: '무료 체험으로 실행',
  runPaid: '이용권 1회로 실행',
  select: '이용 방식을 선택하세요',
  purchase: '이용권 구매하기',
  login: '로그인',
  progress: '실행 상태 보기',
  noCredit: '사용 가능한 이용 횟수가 없어요.',
  changed:
    '이용 가능한 횟수가 변경됐어요. 남은 횟수를 확인하고 이용 방식을 다시 선택해 주세요.',
  active: '이미 진행 중인 실행이 있어요. 최근 이용 내역에서 상태를 확인해 주세요.',
};
const ja: typeof en = {
  use: 'サービスを実行',
  method: '利用方法',
  trial: '無料体験',
  pass: '保有チケット',
  left: (n) => `残り${n}回`,
  owned: (n) => `${n}回分保有`,
  runFree: '無料体験で実行',
  runPaid: 'チケット1回分で実行',
  select: '利用方法を選択してください',
  purchase: 'チケットを購入',
  login: 'ログイン',
  progress: '実行状況を見る',
  noCredit: '利用できる回数がありません。',
  changed:
    '利用可能な回数が変わりました。残り回数を確認し、利用方法を選び直してください。',
  active: 'すでに実行中です。最近の利用履歴で状況を確認できます。',
};

export function serviceDetailCopy(language: string) {
  return language.startsWith('ko') ? ko : language.startsWith('ja') ? ja : en;
}
