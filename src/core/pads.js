/** Connected gamepads. Empty where the page may not ask for them, for example inside a frame of another site: the browser then throws instead of answering. */
export function pads() { try { return [...(navigator.getGamepads?.() || [])].filter(p => p?.connected); } catch { return []; } }
