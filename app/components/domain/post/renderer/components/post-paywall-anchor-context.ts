import { createContext } from 'react';

/** Only the main post detail owns permalink anchors, never feed cards or quoted posts. */
export const PostPaywallAnchorContext = createContext<string | null>(null);
