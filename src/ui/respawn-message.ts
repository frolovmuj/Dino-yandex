import type { RespawnCause } from '../game/simulation.ts';

const messages: Record<RespawnCause, string> = {
  manual: 'Плот возвращён.',
  fall: 'Плот сорвался в пропасть.',
  rock: 'Дино взорвался о шипастый камень.',
  gate: 'Плот задел вращающиеся ворота.',
  pendulum: 'Плот задел маятник.',
  'hanging-log': 'Плот задел подвесное бревно.',
  crab: 'Плот задел краба.',
  'ice-press': 'Плот попал под ледяной пресс.',
  'icicle-arch': 'Плот задел сосульки.',
  'drift-ice': 'Плот задел льдину.',
  sawmill: 'Плот задел лесопилку.',
};

export function formatRespawnMessage(cause: RespawnCause | null, checkpoint: boolean): string {
  const prefix = cause ? messages[cause] : 'Плот вернулся.';
  return `${prefix} ${checkpoint ? 'Возврат к флагу.' : 'Возврат к старту.'}`;
}
