/** Tiny event bus so any section can open the assistant with a prefilled message. */
export const CHAT_EVENT = "gepard:chat";
export function openChat(message?: string) {
  window.dispatchEvent(new CustomEvent(CHAT_EVENT, { detail: message ?? null }));
}
