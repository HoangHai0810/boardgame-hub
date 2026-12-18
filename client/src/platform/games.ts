// Platform game registry — the hub renders one card per entry, and
// PlatformApp mounts the registered component for ?game=<id>.
// Adding a game = one entry here + its component (and, for server mode,
// an engine in games/<id>/ + an id in the server's GAME_IDS set).
// Each game is lazy-loaded: the Sảnh only downloads the game the player
// actually opens (A1 — the old static imports shipped all 4 games +
// both extra transports in the first bundle).
import { lazy, type ComponentType } from 'react';

const CheeseThiefApp = lazy(() => import('../games/cheese-thief/GameApp'));
const MaSoiApp = lazy(() => import('../games/ma-soi/GameApp'));
const UnoApp = lazy(() => import('../games/uno/GameApp'));
const MeoNoApp = lazy(() => import('../games/meo-no/GameApp'));
const GianDiepApp = lazy(() => import('../games/gian-diep/GameApp'));
const LoveLetterApp = lazy(() => import('../games/love-letter/GameApp'));
const CoupApp = lazy(() => import('../games/coup/GameApp'));
const SushiGoApp = lazy(() => import('../games/sushi-go/GameApp'));
const SaboteurApp = lazy(() => import('../games/saboteur/GameApp'));
const ResistanceApp = lazy(() => import('../games/the-resistance/GameApp'));
const WavelengthApp = lazy(() => import('../games/wavelength/GameApp'));
const CodenamesApp = lazy(() => import('../games/codenames/GameApp'));
const JustOneApp = lazy(() => import('../games/just-one/GameApp'));
const SkullApp = lazy(() => import('../games/skull/GameApp'));
const CockroachPokerApp = lazy(() => import('../games/cockroach-poker/GameApp'));
const DixitApp = lazy(() => import('../games/dixit/GameApp'));
const NimmtApp = lazy(() => import('../games/6-nimmt/GameApp'));
const SecretHitlerApp = lazy(() => import('../games/secret-hitler/GameApp'));
const HanabiApp = lazy(() => import('../games/hanabi/GameApp'));
const ForSaleApp = lazy(() => import('../games/for-sale/GameApp'));
const TrioApp = lazy(() => import('../games/trio/GameApp'));
const NoThanksApp = lazy(() => import('../games/no-thanks/GameApp'));
const Flip7App = lazy(() => import('../games/flip-7/GameApp'));

export interface GameDef {
  id: string;
  /** Component mounted for ?game=<id>; absent for coming-soon cards. */
  component?: ComponentType;
  comingSoon?: boolean;
}

export const GAMES: GameDef[] = [
  { id: 'cheese-thief', component: CheeseThiefApp },
  { id: 'ma-soi', component: MaSoiApp },
  { id: 'uno', component: UnoApp },
  { id: 'meo-no', component: MeoNoApp },
  { id: 'gian-diep', component: GianDiepApp },
  { id: 'love-letter', component: LoveLetterApp },
  { id: 'coup', component: CoupApp },
  { id: 'sushi-go', component: SushiGoApp },
  { id: 'saboteur', component: SaboteurApp },
  { id: 'the-resistance', component: ResistanceApp },
  { id: 'wavelength', component: WavelengthApp },
  { id: 'codenames', component: CodenamesApp },
  { id: 'just-one', component: JustOneApp },
  { id: 'skull', component: SkullApp },
  { id: 'cockroach-poker', component: CockroachPokerApp },
  { id: 'dixit', component: DixitApp },
  { id: '6-nimmt', component: NimmtApp },
  { id: 'secret-hitler', component: SecretHitlerApp },
  { id: 'hanabi', component: HanabiApp },
  { id: 'for-sale', component: ForSaleApp },
  { id: 'trio', component: TrioApp },
  { id: 'no-thanks', component: NoThanksApp },
  { id: 'flip-7', component: Flip7App },
];

export const GAME_IDS = new Set(GAMES.filter(g => !g.comingSoon).map(g => g.id));
