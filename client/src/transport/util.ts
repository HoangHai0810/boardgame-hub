export function getClientId(): string {
  let id = sessionStorage.getItem('ct_client_id');
  if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('ct_client_id', id); }
  return id;
}
/** This tab's client id WITHOUT creating one (null on a fresh tab). */
export function getStoredClientId(): string | null {
  try { return sessionStorage.getItem('ct_client_id'); } catch { return null; }
}
/** Persist a resolved client id for this tab. */
export function setStoredClientId(id: string): void {
  try { sessionStorage.setItem('ct_client_id', id); } catch { /* ignore */ }
}
export const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Mouse';

export { makeRoomCode } from '../../../games/room';

/* ----- per-room player ids (Sushi H1: rejoin after a tab close) -----
 * The tab's client id lives in sessionStorage, so a closed tab comes back
 * as a stranger and a mid-game room answers 'started'. Remember, per
 * browser, which id played each room under which name (localStorage
 * survives a tab close). The name is part of the match: a genuinely new
 * player (a different name) never matches and always gets a fresh id.
 * Remembering an id is NOT permission to reuse it — the caller must
 * still prove the seat is free from the room's own retained state
 * (probeReuseCandidates in net-mqtt), so a live seat in another tab of
 * the same browser is never stolen. */
const ROOM_PLAYERS_KEY = 'ct_room_players';
type RoomPlayerEntry = { id: string; name: string; at: number };
function readRoomPlayers(): Record<string, RoomPlayerEntry[]> {
  try {
    const raw = localStorage.getItem(ROOM_PLAYERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}
export function rememberRoomPlayer(gameId: string, code: string, name: string, id: string): void {
  try {
    const all = readRoomPlayers();
    const key = `${gameId}:${String(code).toUpperCase()}`;
    const entry: RoomPlayerEntry = { id, name: cleanName(name), at: Date.now() };
    const list = (all[key] ?? []).filter(e => e && e.id !== id);
    list.unshift(entry);
    all[key] = list.slice(0, 4);
    localStorage.setItem(ROOM_PLAYERS_KEY, JSON.stringify(all));
  } catch { /* storage unavailable (private mode, tests) — rejoin just won't persist */ }
}
/** Ids this browser used in this room under this name, newest first. */
export function recallRoomPlayers(gameId: string, code: string, name: string): string[] {
  try {
    const all = readRoomPlayers();
    const list = all[`${gameId}:${String(code).toUpperCase()}`] ?? [];
    const want = cleanName(name).toLowerCase();
    const out: string[] = [];
    for (const e of list) {
      if (e && typeof e.id === 'string' && cleanName(e.name).toLowerCase() === want && !out.includes(e.id)) out.push(e.id);
    }
    return out;
  } catch { return []; }
}
