import { uiText } from '~/lib/i18n';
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
    throw new Error(uiText('editor.yourLoginHasChangedLogInAgainBeforeUploading_d959b'));
}
