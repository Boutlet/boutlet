type MediaSession = { generation: number; session?: { viewerId: string | null } };
type EditorIdentity = { generation: number; viewerId: string };

export function assertPostEditorMediaSession(
  current: MediaSession,
  mounted: EditorIdentity,
  viewerId: string,
) {
  if (
    !viewerId ||
    viewerId !== mounted.viewerId ||
    current.generation !== mounted.generation ||
    (current.session !== undefined && current.session.viewerId !== viewerId)
  )
    throw new Error('로그인 정보가 변경되었어요. 다시 로그인한 뒤 업로드해주세요.');
}
