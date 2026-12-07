export function persistSession(runtime, key, state) {
  try {
    runtime.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    return false;
  }
  // A loaded share link is a snapshot. Remove it after editing so reload restores
  // the current local draft instead of silently restoring the old shared plan.
  if (new URLSearchParams(runtime.location.hash.slice(1)).has('session')) {
    try { runtime.history.replaceState(null, '', runtime.location.pathname + runtime.location.search); } catch { /* Storage still preserves the draft. */ }
  }
  return true;
}
