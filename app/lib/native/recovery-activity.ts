type RecoveryActivity = { isProtected: () => boolean };
type RecoveryWindow = Window & { __boutletRecoveryActivity?: RecoveryActivity };
type Registry = {
  previous: RecoveryActivity | undefined;
  activity: RecoveryActivity;
  checks: Set<() => boolean>;
};

const registries = new WeakMap<RecoveryWindow, Registry>();

/** Keep automatic WebView recovery from interrupting an editor or wallet operation. */
export function acquireRecoveryActivity(
  isProtected: () => boolean = () => true,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const target = window as RecoveryWindow;
  let registry = registries.get(target);
  if (!registry) {
    const previous = target.__boutletRecoveryActivity;
    const checks = new Set<() => boolean>();
    const activity = {
      isProtected() {
        try {
          if (previous?.isProtected()) return true;
          for (const check of checks) if (check()) return true;
          return false;
        } catch {
          // Unknown in-flight state should never trigger a destructive refresh.
          return true;
        }
      },
    };
    registry = { previous, activity, checks };
    registries.set(target, registry);
    target.__boutletRecoveryActivity = activity;
  }
  // A distinct token allows two callers to safely use the same check function.
  const check = () => isProtected();
  registry.checks.add(check);
  const active = registry;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    active.checks.delete(check);
    if (active.checks.size) return;
    registries.delete(target);
    if (target.__boutletRecoveryActivity !== active.activity) return;
    if (active.previous) target.__boutletRecoveryActivity = active.previous;
    else delete target.__boutletRecoveryActivity;
  };
}
