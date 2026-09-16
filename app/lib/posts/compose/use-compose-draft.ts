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
        isCurrentSession: () => getListSession(client).generation === generation,
      });
    },
    // initialValue is deliberately a seed, not a controlled document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, viewerId, sessionKey],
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
    update: controller.update,
    flush: controller.flush,
    publish: controller.publish,
    discard: controller.discard,
    cancelPending: controller.deactivate,
  };
}
