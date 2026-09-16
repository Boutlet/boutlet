import type { PostEditorInstance } from '../schema/post-editor-schema';

// The current Server contract flattens root blocks and only keeps same-kind nested lists.
// Reject shapes it cannot round-trip rather than let a successful save discard content.
export function assertEditorDocumentSupported(document: PostEditorInstance['document']) {
  const visit = (blocks: PostEditorInstance['document'], parentType?: string) => {
    for (const block of blocks) {
      if (parentType && parentType !== 'paywall' && block.type !== parentType)
        throw new Error(
          '목록 안에는 같은 종류의 목록만 들여쓸 수 있어요. 다른 블록은 바깥으로 이동해주세요.',
        );
      if (
        block.children.length &&
        block.type !== 'paywall' &&
        !['bulletListItem', 'numberedListItem', 'checkListItem'].includes(block.type)
      )
        throw new Error('목록 이외의 블록은 들여쓰기 없이 작성해주세요.');
      if (
        block.type === 'numberedListItem' &&
        block.props.start &&
        Number(block.props.start) !== 1
      )
        throw new Error('목록 시작 번호는 1로 설정해주세요.');
      if (
        block.type === 'table' &&
        (block.content.headerRows || block.content.headerCols)
      )
        throw new Error(
          '표 머리글 구분은 아직 저장할 수 없어요. 일반 셀로 변경해주세요.',
        );
      if ((block.type === 'image' || block.type === 'video') && !block.props.url)
        throw new Error('빈 이미지·영상 블록을 삭제하거나 업로드를 완료해주세요.');
      if (block.type === 'linkPreview' && !block.props.linkPreviewId)
        throw new Error(
          '링크 미리보기를 준비 중이에요. 실패한 미리보기는 삭제한 뒤 다시 추가해주세요.',
        );
      visit(block.children, block.type);
    }
  };
  visit(document);
}
