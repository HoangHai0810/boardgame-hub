// Registry of the authoritative host engines, one per game.
// The transports (MQTT + PeerJS) are payload-agnostic: they construct the
// engine for the room's game and forward intents/states as JSON. The only
// contract an engine must satisfy is this surface (states are JSON, so the
// transport never inspects their shape).
import { HostEngine as CheeseThiefEngine } from '../games/cheese-thief/hostEngine';
import { HostEngine as MaSoiEngine } from '../games/ma-soi/hostEngine';
import { HostEngine as UnoEngine } from '../games/uno/hostEngine';
import { HostEngine as MeoNoEngine } from '../games/meo-no/hostEngine';
import { HostEngine as GianDiepEngine } from '../games/gian-diep/hostEngine';
import { HostEngine as LoveLetterEngine } from '../games/love-letter/hostEngine';
import { HostEngine as CoupEngine } from '../games/coup/hostEngine';
import { HostEngine as SushiGoEngine } from '../games/sushi-go/hostEngine';
import { HostEngine as SaboteurEngine } from '../games/saboteur/hostEngine';
import { HostEngine as ResistanceEngine } from '../games/the-resistance/hostEngine';
import { HostEngine as WavelengthEngine } from '../games/wavelength/hostEngine';
import { HostEngine as CodenamesEngine } from '../games/codenames/hostEngine';
import { HostEngine as JustOneEngine } from '../games/just-one/hostEngine';
import { HostEngine as SkullEngine } from '../games/skull/hostEngine';
import { HostEngine as CockroachPokerEngine } from '../games/cockroach-poker/hostEngine';
import { HostEngine as DixitEngine } from '../games/dixit/hostEngine';
import { HostEngine as NimmtEngine } from '../games/6-nimmt/hostEngine';
import { HostEngine as SecretHitlerEngine } from '../games/secret-hitler/hostEngine';
import { HostEngine as HanabiEngine } from '../games/hanabi/hostEngine';
import { HostEngine as ForSaleEngine } from '../games/for-sale/hostEngine';
import { HostEngine as TrioEngine } from '../games/trio/hostEngine';
import { HostEngine as NoThanksEngine } from '../games/no-thanks/hostEngine';
import { HostEngine as Flip7Engine } from '../games/flip-7/hostEngine';

export interface EngineLike {
  state: any;
  resumeTimers(): void;
  broadcast(): void;
  dispose?(): void;
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): any;
  disconnect(playerId: string): void;
  canAcceptJoin(playerId: string): 'ok' | 'started' | 'full';
  handle(player: any, msg: any): void;
}

export type EngineCtor = new (code: string, hooks: any) => EngineLike;

export const ENGINES: Record<string, EngineCtor> = {
  'cheese-thief': CheeseThiefEngine as unknown as EngineCtor,
  'ma-soi': MaSoiEngine as unknown as EngineCtor,
  'uno': UnoEngine as unknown as EngineCtor,
  'meo-no': MeoNoEngine as unknown as EngineCtor,
  'gian-diep': GianDiepEngine as unknown as EngineCtor,
  'love-letter': LoveLetterEngine as unknown as EngineCtor,
  'coup': CoupEngine as unknown as EngineCtor,
  'sushi-go': SushiGoEngine as unknown as EngineCtor,
  'saboteur': SaboteurEngine as unknown as EngineCtor,
  'the-resistance': ResistanceEngine as unknown as EngineCtor,
  'wavelength': WavelengthEngine as unknown as EngineCtor,
  'codenames': CodenamesEngine as unknown as EngineCtor,
  'just-one': JustOneEngine as unknown as EngineCtor,
  'skull': SkullEngine as unknown as EngineCtor,
  'cockroach-poker': CockroachPokerEngine as unknown as EngineCtor,
  'dixit': DixitEngine as unknown as EngineCtor,
  '6-nimmt': NimmtEngine as unknown as EngineCtor,
  'secret-hitler': SecretHitlerEngine as unknown as EngineCtor,
  'hanabi': HanabiEngine as unknown as EngineCtor,
  'for-sale': ForSaleEngine as unknown as EngineCtor,
  'trio': TrioEngine as unknown as EngineCtor,
  'no-thanks': NoThanksEngine as unknown as EngineCtor,
  'flip-7': Flip7Engine as unknown as EngineCtor,
};

export function engineFor(gameId: string): EngineCtor | null {
  return ENGINES[gameId] ?? null;
}
