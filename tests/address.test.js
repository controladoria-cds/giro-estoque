import test from 'node:test';
import assert from 'node:assert/strict';
import { itemAddress, warehouseStock } from '../src/analysis.js';

const row = (shelfCode, partitionCode, extra = {}) => ({ shelfCode, partitionCode, stock: 1, ...extra });

test('endereço: prateleira é o nível e repartição é a estante, em qualquer ordem', () => {
  assert.equal(itemAddress(row('2', 'I')), '2I');
  assert.equal(itemAddress(row('I', '2')), '2I');
  assert.equal(itemAddress(row('', '0-i')), '0I');
  assert.equal(itemAddress(row('', '', { address: ' 5j ' })), '5J');
});

test('endereço: Q, R, S e Z não têm nível; vazio, 0 e letra desconhecida ficam fora', () => {
  assert.equal(itemAddress(row('0', 'Z')), 'Z');
  assert.equal(itemAddress(row('3', 'Q')), 'Q');
  assert.equal(itemAddress(row('', 'S')), 'S');
  for (const [shelf, partition] of [['0', '0'], ['', ''], ['1', 'K'], ['1', '']]) assert.equal(itemAddress(row(shelf, partition)), '');
});

test('estoque no mapa: saldo zero ou negativo não aparece', () => {
  const rows = [row('5', 'A'), row('1', 'A', { stock: 0 }), row('1', 'A', { stock: -2 }), row('0', '0'), row('1', 'B', { stock: null })];
  const { places, unmapped, maxLevel } = warehouseStock(rows);
  assert.deepEqual([...places.keys()], ['5A']);
  assert.equal(unmapped.length, 1);
  assert.equal(maxLevel, 5);
});

test('estoque no mapa: local 625 em 1S (refeitório) fica fora, e sem endereço', () => {
  const rows = [row('1', 'S', { localCode: '625' }), row('0', 'S', { localCode: '625' }), row('1', 'S', { localCode: '7' }), row('1', 'A', { localCode: 625 }), row('', '', { localCode: '625' }), row('', '', { localCode: '7' })];
  const { places, unmapped } = warehouseStock(rows);
  assert.equal(places.get('S').length, 2);
  assert.equal(places.get('1A').length, 1);
  assert.deepEqual(unmapped.map(item => item.localCode), ['7']);
});
