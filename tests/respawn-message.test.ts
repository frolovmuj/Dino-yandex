import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRespawnMessage } from '../src/ui/respawn-message.ts';

test('respawn messages name each cause and always suffix the correct destination', () => {
  const cases = [
    ['manual', 'Плот возвращён.'],
    ['fall', 'Плот сорвался в пропасть.'],
    ['rock', 'Дино взорвался о шипастый камень.'],
    ['gate', 'Плот задел вращающиеся ворота.'],
    ['pendulum', 'Плот задел маятник.'],
    ['hanging-log', 'Плот задел подвесное бревно.'],
    ['crab', 'Плот задел краба.'],
    ['ice-press', 'Плот попал под ледяной пресс.'],
    ['icicle-arch', 'Плот задел сосульки.'],
    ['drift-ice', 'Плот задел льдину.'],
    ['sawmill', 'Плот задел лесопилку.'],
  ] as const;
  for (const [cause, prefix] of cases) {
    assert.equal(formatRespawnMessage(cause, true), `${prefix} Возврат к флагу.`);
    assert.equal(formatRespawnMessage(cause, false), `${prefix} Возврат к старту.`);
  }
  assert.equal(formatRespawnMessage(null, true), 'Плот вернулся. Возврат к флагу.');
});
