/** An on/off choice of the player, kept in localStorage and shared with the page as a store. */
function createSetting(key: string, initial: boolean) {
  const listeners = new Set<() => void>();
  let value: boolean | null = null;

  const get = () => {
    if (value === null) {
      try {
        const stored = window.localStorage.getItem(key);
        value = stored === null ? initial : stored === "on";
      } catch {
        value = initial;
      }
    }
    return value;
  };

  const set = (on: boolean) => {
    value = on;
    try {
      window.localStorage.setItem(key, on ? "on" : "off");
    } catch {
      // Without storage access the choice only lasts until the page is left.
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { get, set, toggle: () => set(!get()), subscribe, initial };
}

export type Setting = ReturnType<typeof createSetting>;

/** Music while a round runs. */
export const musicSetting = createSetting("pulse-tetris-music", true);
/** The cross piece "+", which the original game doesn't have. */
export const crossSetting = createSetting("pulse-tetris-cross", true);
