import { cn } from 'tailwind-variants';

export type StateClassName<State> = string | ((state: State) => string | undefined);

/**
 * Adds BUI's base classes without removing Base UI's state-based `className` API.
 */
export function mergeStateClassName<State>(
  baseClassName: string,
  className: StateClassName<State> | undefined,
): StateClassName<State> {
  if (typeof className === 'function') {
    return (state) => cn(baseClassName, className(state));
  }

  return cn(baseClassName, className);
}
