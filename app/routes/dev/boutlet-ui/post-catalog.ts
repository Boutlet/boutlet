import type { ComponentGroupDefinition } from './component-catalog';
import { PostArticleStory } from './stories/post/article.story';
import { PostBookmarksStory } from './stories/post/bookmarks.story';
import { PostCommentsStory } from './stories/post/comments.story';
import {
  PostCodeStory,
  PostEmbedStory,
  PostHtmlStory,
  PostTableStory,
} from './stories/post/content.story';
import { PostDocumentStory } from './stories/post/document.story';
import { PostGoogleWorkspaceStory } from './stories/post/google-workspace.story';
import { PostIconsStory } from './stories/post/icons.story';
import { PostImageCarouselStory } from './stories/post/image-carousel.story';
import { PostImageCarouselEditorStory } from './stories/post/image-carousel-editor.story';
import { PostInstagramStory } from './stories/post/instagram.story';
import { PostItemStory } from './stories/post/item.story';
import {
  PostImageStory,
  PostLinkPreviewStory,
  PostVideoStory,
} from './stories/post/media.story';
import { PostMoreStory } from './stories/post/more.story';
import { PostNotionStory } from './stories/post/notion.story';
import { OutletStory } from './stories/post/outlet.story';
import { PostPaywallStory } from './stories/post/paywall.story';
import { PostPaywallEditorStory } from './stories/post/paywall-editor.story';
import { PostReactionsStory } from './stories/post/reactions.story';
import {
  PostChecklistStory,
  PostDividerStory,
  PostHeadingStory,
  PostInlineStory,
  PostListStory,
  PostParagraphStory,
  PostQuoteStory,
} from './stories/post/text.story';
import { PostThreadsStory } from './stories/post/threads.story';
import { PostXStory } from './stories/post/x.story';
import { PostYouTubeStory } from './stories/post/youtube.story';

export const postComponentGroup = {
  id: 'post',
  label: 'Post',
  stories: [
    {
      id: 'item',
      label: 'Post Item',
      description:
        '포스트 카드의 하단 인용과 Bout·Mission·Signal의 표준 스레드 상세를 화자·인용 유무별로 확인합니다.',
      Story: PostItemStory,
    },
    {
      id: 'article',
      label: 'Article',
      description:
        '일반 아티클과 Bout의 원문 인용, Mission·Signal의 Bout 요약 인용을 확인합니다.',
      Story: PostArticleStory,
    },
    {
      id: 'icons',
      label: 'Domain Icons',
      description:
        'Mission의 물음표·퀘스트 아이콘 3안을 크기별 배지와 카드에서 비교합니다. Bout·Signal은 현재 안을 유지합니다.',
      Story: PostIconsStory,
    },
    {
      id: 'more',
      label: 'More',
      description:
        '역할별 더 보기 메뉴와 삭제·차단·신고 확인창, 실패 후 재시도를 확인합니다.',
      Story: PostMoreStory,
    },
    {
      id: 'comments',
      label: 'Comments',
      description: '댓글 목록·답글·멘션·작성 및 세 가지 화면 구성을 확인합니다.',
      Story: PostCommentsStory,
    },
    {
      id: 'bookmarks',
      label: 'Bookmarks',
      description:
        '북마크 채움 애니메이션과 낙관적 저장, 취소 및 실패 복구를 확인합니다.',
      Story: PostBookmarksStory,
    },
    {
      id: 'reactions',
      label: 'Reactions',
      description: '반응별 집계와 16개 이모지 선택, 낙관적 업데이트를 확인합니다.',
      Story: PostReactionsStory,
    },
    {
      id: 'heading',
      label: 'Heading',
      description: '제목 단계, 정렬과 본문 밀도를 확인합니다.',
      Story: PostHeadingStory,
    },
    {
      id: 'paragraph',
      label: 'Paragraph',
      description: '본문의 줄바꿈, 정렬과 빈 문단을 확인합니다.',
      Story: PostParagraphStory,
    },
    {
      id: 'inline',
      label: 'Inline',
      description: '텍스트 강조, 링크, 멘션과 색상을 확인합니다.',
      Story: PostInlineStory,
    },
    {
      id: 'list',
      label: 'List',
      description: '글머리표와 번호 목록의 중첩 구조를 확인합니다.',
      Story: PostListStory,
    },
    {
      id: 'checklist',
      label: 'Checklist',
      description: '저장된 체크 상태를 표시하는 읽기 전용 목록입니다.',
      Story: PostChecklistStory,
    },
    {
      id: 'quote',
      label: 'Quote',
      description: '인용문과 출처를 표시합니다.',
      Story: PostQuoteStory,
    },
    {
      id: 'divider',
      label: 'Divider',
      description: '본문의 내용을 나누는 구분선입니다.',
      Story: PostDividerStory,
    },
    {
      id: 'code',
      label: 'Code',
      description: '코드의 표시, 복사와 높이 제한을 확인합니다.',
      Story: PostCodeStory,
    },
    {
      id: 'table',
      label: 'Table',
      description: '표의 셀, 가로 스크롤과 높이 제한을 확인합니다.',
      Story: PostTableStory,
    },
    {
      id: 'image',
      label: 'Image',
      description: '이미지, 캡션, 확대와 로딩 상태를 확인합니다.',
      Story: PostImageStory,
    },
    {
      id: 'image-carousel',
      label: 'Image Carousel',
      description:
        '이미지 슬라이드의 크기·페이지 표시 옵션·차단 상태, 전체보기와 포스트 본문 구성을 확인합니다.',
      Story: PostImageCarouselStory,
    },
    {
      id: 'image-carousel-editor',
      label: 'Image Carousel Editor',
      description:
        '상단 사진 컨트롤과 마지막 사진 옆 추가 버튼, 하단 현재 사진 안내·순서·삭제, 블록 전환과 실행 취소·다시 실행을 확인합니다.',
      Story: PostImageCarouselEditorStory,
    },
    {
      id: 'paywall',
      label: 'Paywall / 유료 구간',
      description:
        '썸네일·본문 구조, 피드·상세 폭과 구매 전·결제 확인·언락·작성자·판매 종료 상태를 확인합니다. 지갑·로그인·실제 결제 없이 로컬 예시만 동작합니다.',
      Story: PostPaywallStory,
    },
    {
      id: 'paywall-editor',
      label: 'Paywall Editor',
      description:
        '로컬 전용 편집기에서 유료 구간의 빈 문단·연속 Enter와 초안·게시된 글의 경계 보호를 확인합니다. 서버 저장과 업로드는 실행하지 않습니다.',
      Story: PostPaywallEditorStory,
    },
    {
      id: 'outlet',
      label: 'Outlet / 아울렛',
      description:
        '유료 구간별 상품 그리드·구매 완료·판매 종료·열람 권한 상태와 3개 언어, 모바일 배치를 확인합니다.',
      Story: OutletStory,
    },
    {
      id: 'video',
      label: 'Video',
      description: '영상의 재생, 처리 중 상태와 오류를 확인합니다.',
      Story: PostVideoStory,
    },
    {
      id: 'link-preview',
      label: 'Link Preview',
      description: '링크 카드의 메타 정보와 상태를 확인합니다.',
      Story: PostLinkPreviewStory,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      description: '공식 영상 위젯, 원문 링크 위치와 편집·링크 자동 전환을 확인합니다.',
      Story: PostYouTubeStory,
    },
    {
      id: 'x',
      label: 'X',
      description:
        '공식 X 포스트 위젯의 원문 링크·언어·화면 폭, 기존 링크 호환과 편집을 확인합니다.',
      Story: PostXStory,
    },
    {
      id: 'threads',
      label: 'Threads',
      description:
        '공식 Threads 위젯, 원문 링크·언어·피드 미리보기와 URL 편집을 확인합니다.',
      Story: PostThreadsStory,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      description:
        '공식 포스트·릴스 위젯, Threads SDK 공존, 피드 미리보기와 URL 편집을 확인합니다.',
      Story: PostInstagramStory,
    },
    {
      id: 'google-workspace',
      label: 'Google Workspace',
      description:
        '공식 문서·설문·차트·일정·Drive 뷰어의 크기, 피드 조작, 링크 편집과 복원을 확인합니다.',
      Story: PostGoogleWorkspaceStory,
    },
    {
      id: 'notion',
      label: 'Notion',
      description:
        '공개 Notion Site 공식 뷰어, 고정 높이·확대·언어·링크 편집과 복원을 확인합니다.',
      Story: PostNotionStory,
    },
    {
      id: 'embed',
      label: 'Embed',
      description: '삽입 콘텐츠와 링크 대체 표시를 확인합니다.',
      Story: PostEmbedStory,
    },
    {
      id: 'html',
      label: 'HTML',
      description: '허용한 HTML 서식으로 저장된 본문을 표시합니다.',
      Story: PostHtmlStory,
    },
    {
      id: 'document',
      label: 'Document',
      description: '여러 블록을 조합한 문서와 피드 미리보기를 확인합니다.',
      Story: PostDocumentStory,
    },
  ],
} as const satisfies ComponentGroupDefinition;
