// Platform shell: ?game=<id> mounts that game, anything else (or an
// unknown id) shows the Sảnh. The game itself owns everything below its
// own landing — the shell never reaches into a game's screens.
// v60 hotfix: the shell owns document.title (the ONLY place that sets
// it; index.html keeps the static Sảnh title as the fallback). Opening
// ?game=<id> titles the tab "<Game name> — Sảnh Board Game" with the
// name in the current language; back at the Sảnh the title returns.
import { Suspense, useEffect } from 'react';
import { GAMES } from './games';
import { t, type Lang } from './i18n';
import Hub from './Hub';

/** Static Sảnh title — identical to the <title> in index.html. */
export const HUB_TITLE = 'Sảnh Board Game — Chuột Phô Mai · Ma Sói · Uno · Mèo Nổ';

export function useDocumentTitle(gameId: string) {
  useEffect(() => {
    const lang = (localStorage.getItem('ct_lang') as Lang) || 'vi';
    const d = t(lang);
    const names: Record<string, string> = {
      'cheese-thief': d.cheeseName,
      'ma-soi': d.wolfName,
      uno: d.unoName,
      'meo-no': d.meoName,
      'gian-diep': d.spyName,
      'love-letter': d.loveName,
      coup: d.coupName,
      'sushi-go': d.sushiName,
      saboteur: d.sabName,
      'the-resistance': d.resName,
      wavelength: d.wlName,
    };
    const name = names[gameId];
    document.title = name ? `${name} — Sảnh Board Game` : HUB_TITLE;
  }, [gameId]);
}

export default function PlatformApp() {
  const gameId = new URLSearchParams(location.search).get('game') || '';
  const game = GAMES.find(g => g.id === gameId && g.component);
  useDocumentTitle(game ? game.id : '');
  if (!game?.component) return <Hub />;
  const Game = game.component;
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#15122B] flex items-center justify-center"><p className="text-[#FFF3CF] font-extrabold text-xl">Đang tải game…</p></div>}>
      <Game />
    </Suspense>
  );
}
