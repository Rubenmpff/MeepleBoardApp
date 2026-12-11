// C12/D8: the API refused a request because a legal version must be accepted first; the gate listens and opens.
const listeners = new Set<() => void>();
export const onLegalRequired = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const signalLegalRequired = () => listeners.forEach(listener => listener());
