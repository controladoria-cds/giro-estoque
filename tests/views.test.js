import assert from 'node:assert/strict';
import test from 'node:test';
import { idleByLocation } from '../src/analysis.js';
import { mergeHistory } from '../src/saved-import.js';
import { buildRankingMarkup, buildTrendMarkup } from '../src/ui/markup.js';

const row = (localCode, stockValue, daysSince, extra = {}) => ({ stock: 1, localCode, stockValue, daysSince, obsoleteLocation: false, ...extra });

test('ranking soma o valor parado por local, sem obsoletos nem itens recentes', () => {
  const ranking = idleByLocation([row('7', 100, 200), row('7', 50, 400), row('<b>', 30, 180), row('2', 999, 10), row('1', 999, 500, { obsoleteLocation: true })]);
  assert.equal(ranking.total, 180);
  assert.deepEqual(ranking.list.map(place => [place.location, place.value]), [['7', 150], ['<b>', 30]]);
  const markup = buildRankingMarkup(ranking);
  assert.match(markup, /Local 7 concentra 83% do valor parado/);
  assert.doesNotMatch(markup, /<b>/, 'local vindo da planilha escapado');
});

test('histórico guarda um ponto por dia e o título da evolução diz a conclusão', () => {
  const first = { day: '2026-11-03', idle: 200, obsolete: 0, total: 1000 };
  const list = mergeHistory(mergeHistory([first], { ...first, day: '2026-12-14', idle: 180 }), { ...first, day: '2026-12-14', idle: 150 });
  assert.deepEqual(list.map(item => item.idle), [200, 150]);
  assert.match(buildTrendMarkup(list), /Valor parado caiu 25% desde 03\/11/);
  assert.match(buildTrendMarkup([first]), /importar o relatório de outro dia/);
});
