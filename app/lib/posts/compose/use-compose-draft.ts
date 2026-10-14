import { useQueryClient } from '@tanstack/react-query';
import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import { getListSession } from '~/lib/lists/list-session';

import {
  ComposeDraftController,
  type ComposeDraftOptions,
} from './compose-draft-controller';

/** Mount with a new sessionKey when the selected draft changes. */
export function useComposeDraft({
  viewerId,
  sessionKey,
  ...options
}: Omit<ComposeDraftOptions, 'isCurrentSession'> & {
  viewerId: string;
  sessionKey: string;
}) {
  const client = useQueryClient();
  const controller = useMemo(
    () => {
      const generation = getListSession(client).generation;
      return new ComposeDraftController({
        ...options,
        isCurrentSession: () => {
          const current = getListSession(client);
          return (
            current.generation === generation &&
            (!current.session || current.session.viewerId === viewerId)
          );
        },
      });
    },
    // initialValue is deliberately a seed, not a controlled document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, viewerId, sessionKey, options.mode],
  );
  useLayoutEffect(() => {
    controller.activate();
    return controller.deactivate;
  }, [controller]);
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  return {
    ...state,
    getSnapshot: controller.getSnapshot,
    update: controller.update,
    updateFromEditor: controller.updateFromEditor,
    flush: controller.flush,
    publish: controller.publish,
    recover: controller.recover,
    canRecover: controller.canRecover(),
    discard: controller.discard,
    cancelPending: controller.deactivate,
  };
}
