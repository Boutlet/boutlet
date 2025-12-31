import { ReactionKind } from '@prisma/client';

export const REACTION_KINDS: { [key in ReactionKind]?: string } = {
  [ReactionKind.like]: '👍',
  [ReactionKind.love]: '❤️',
  [ReactionKind.laugh]: '😂',
  // [ReactionKind.wow]: '😮',
  [ReactionKind.sad]: '😢',
  ['party']: '🥳',
  ['fire']: '🔥',
  [ReactionKind.eyes]: '👀',
  [ReactionKind.checked]: '☑️',
  [ReactionKind.rocket]: '🚀',
  [ReactionKind.angry]: '😡',
  // [ReactionKind.moon]: '🌕',
};
