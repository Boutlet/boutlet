// 특정 BlockNote editor 인스턴스에서 현재 커서/선택 영역이 paywall 블록 내부에 있는지 확인
export function isInsidePaywall(editor: any): boolean {
  if (!editor) return false;

  // 1) selection 우선 (이미지/파일 블록은 보통 selection으로 잡히는 경우가 많음)
  const selection = editor.getSelection?.(); //  [oai_citation:2‡BlockNote](https://www.blocknotejs.org/docs/reference/editor/cursor-selections)
  const selectedBlock = selection?.blocks?.[0];

  // 2) 없으면 text cursor 위치의 block 사용
  const cursorBlock = editor.getTextCursorPosition?.()?.block; //  [oai_citation:3‡BlockNote](https://www.blocknotejs.org/docs/reference/editor/cursor-selections)
  let block = selectedBlock ?? cursorBlock;

  // block이 없으면 fallback: 보호 아님
  if (!block) return false;

  // 3) 부모 체인을 타고 올라가며 paywall 탐색
  while (block) {
    if (block.type === 'paywall') return true;

    // getParentBlock은 BlockManager API에 존재  [oai_citation:4‡UNPKG](https://app.unpkg.com/%40blocknote/core%400.46.1/files/types/src/editor/managers/BlockManager.d.ts)
    block = editor.getParentBlock?.(block.id);
  }
  return false;
}
