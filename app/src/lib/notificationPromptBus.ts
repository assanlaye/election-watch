type Listener = () => void;

const listeners = new Set<Listener>();

/** Ask the soft-prompt UI to appear (e.g. right after casting a ballot). */
export function requestNotificationPrompt() {
  listeners.forEach((listener) => listener());
}

export function onRequestNotificationPrompt(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
