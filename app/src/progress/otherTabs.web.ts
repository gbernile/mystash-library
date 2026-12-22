/** Calls back with what another tab has just saved. */
export function onOtherTab(key: string, changed: (text: string) => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === key && event.newValue) changed(event.newValue);
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
