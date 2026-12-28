// Aba 3D: onde cada item com saldo está no almoxarifado. A cena fica em warehouse/scene.js e a regra
// de endereço em analysis/address.js; aqui só a lista lateral, a busca e o ciclo de vida da cena.
// Respeita o filtro de Local; os outros filtros da tabela não afetam o 3D.
import { itemAddress, normalize, warehouseStock } from '../analysis.js';
import { matchesLocation } from '../dashboard.js';
import { AREAS, placeTitle, RACKS } from '../warehouse/layout.js';
import { createWarehouseScene } from '../warehouse/scene.js';
import { displayItemName, escapeHtml, itemCurrency } from './markup.js';

export function createView3d(ui) {
  const { state, el } = ui;
  const search = el('#view3d-search');
  const panel = el('#view3d-list');
  const stage = el('#view3d-stage');
  let scene = null;
  let built = null;
  let stock = null;
  let shown = [];
  let token = 0;

  const visible = () => el('.shell').dataset.view === '3d';

  function release3d() {
    token += 1;
    scene?.dispose();
    scene = null;
    built = null;
  }

  function itemHtml(row, index) {
    const key = itemAddress(row);
    const days = Number.isFinite(row.daysSince) ? ` · Dias sem giro ${row.daysSince}` : '';
    // A planilha traz o valor do saldo inteiro; a lista mostra o unitário.
    const value = Number.isFinite(row.stockValue) && row.stock > 0 ? `${itemCurrency(row.stockValue / row.stock)} un.` : '';
    const action = (row.actions ?? [row.action]).filter(Boolean).join(', ');
    return `<li><button type="button" data-view3d-item="${index}"><strong>${escapeHtml(row.sku || `Linha ${row.row}`)} · ${escapeHtml(key || 'sem endereço')}</strong><span class="view3d-value">${escapeHtml(value)}</span><span class="view3d-name">${escapeHtml(displayItemName(row.item))}</span><small>Qtde ${escapeHtml(row.stock.toLocaleString('pt-BR'))}${row.localCode ? ` · Local ${escapeHtml(row.localCode)}` : ''}${escapeHtml(days)}${action ? ` · ${escapeHtml(action)}` : ''}</small></button></li>`;
  }

  // Soma do valor do saldo; vazio quando a planilha não traz valor.
  function money(rows) {
    const values = rows.map(row => row.stockValue).filter(Number.isFinite);
    return values.length ? itemCurrency(values.reduce((sum, value) => sum + value, 0)) : '';
  }

  function showList(title, rows) {
    shown = rows;
    const place = state.locationFilter ? ` · Local ${state.locationFilter}` : '';
    const total = money(rows);
    const value = total ? ` · ${total}` : '';
    panel.innerHTML = `<h3>${escapeHtml(title)}</h3><p>${rows.length} ${rows.length === 1 ? 'item' : 'itens'} com saldo${escapeHtml(value + place)}</p><ul>${rows.map(itemHtml).join('')}</ul>`;
    panel.scrollTop = 0;
  }

  function intro() {
    const total = [...stock.places.values()].reduce((sum, rows) => sum + rows.length, stock.unmapped.length);
    const place = state.locationFilter ? ` · Local ${state.locationFilter}` : '';
    const off = stock.unmapped.length;
    shown = [];
    panel.innerHTML = `<h3>${total} ${total === 1 ? 'item' : 'itens'} com saldo</h3><p>${escapeHtml(`Clique num nível ou busque um item${place}`)}</p>${off ? `<button type="button" class="discreet-button" data-view3d-unmapped>${off} sem endereço no mapa</button>` : ''}`;
  }

  // Letra da estante: tudo dela, do nível 0 ao mais alto.
  const isRack = key => Boolean(RACKS[key]) && RACKS[key].kind !== 'thin';

  function fillRacks() {
    const letters = [...Object.keys(RACKS), ...Object.keys(AREAS).filter(key => !AREAS[key].onlyWithStock || stock.places.has(key))];
    el('#view3d-racks').innerHTML = letters.map(letter => `<button type="button" data-view3d-rack="${letter}" aria-pressed="false" title="${escapeHtml(isRack(letter) ? `Estante ${letter} inteira` : placeTitle(letter))}">${letter}</button>`).join('');
  }

  function press(letter) {
    for (const button of el('#view3d-racks').children) button.setAttribute('aria-pressed', String(button.dataset.view3dRack === letter));
  }

  function openRack(letter) {
    const keys = Array.from({ length: stock.maxLevel + 1 }, (_, level) => `${level}${letter}`);
    scene?.mark(keys);
    scene?.focus(keys[Math.floor(stock.maxLevel / 2)], RACKS[letter].width);
    showList(`Estante ${letter} · 0${letter} a ${stock.maxLevel}${letter}`, keys.flatMap(key => stock.places.get(key) ?? []));
  }

  function open(key) {
    press(RACKS[key] || AREAS[key] ? key : key.slice(1));
    if (isRack(key)) { openRack(key); return; }
    scene?.mark([key]);
    scene?.focus(key);
    showList(placeTitle(key), stock.places.get(key) ?? []);
  }

  function runSearch() {
    if (!stock) return;
    const query = normalize(search.value);
    press('');
    if (query.length < 3) { scene?.mark([]); intro(); return; }
    const rows = [...stock.places.values(), stock.unmapped].flat().filter(row => normalize(`${row.sku} ${row.item}`).includes(query));
    const keys = [...new Set(rows.map(itemAddress).filter(key => key && (AREAS[key] || RACKS[key] || RACKS[key.slice(1)])))];
    scene?.mark(keys);
    showList('Busca', rows, ` · ${keys.length} ${keys.length === 1 ? 'endereço' : 'endereços'}`);
    if (keys.length === 1) scene?.focus(keys[0]);
    else if (keys.length) scene?.home();
  }

  function reset() {
    search.value = '';
    press('');
    scene?.mark([]);
    scene?.home();
    if (stock) intro();
  }

  function setStatus(text) {
    el('#view3d-status').textContent = text;
    el('#view3d-status').hidden = !text;
  }

  // Monta (ou refaz) a cena quando a aba está aberta e o estoque mudou.
  async function render3d() {
    if (!visible()) return;
    if (built && built.rows === state.allResults && built.location === state.locationFilter) return;
    release3d();
    const run = token;
    const rows = state.allResults.filter(row => matchesLocation(row, state.locationFilter));
    stock = warehouseStock(rows);
    const total = money([...stock.places.values(), stock.unmapped].flat());
    el('#view3d-total').textContent = total ? `Valor em estoque: ${total}` : '';
    fillRacks();
    search.value = '';
    intro();
    if (!['shelfCode', 'partitionCode', 'address'].some(key => ui.isMapped(key))) {
      setStatus('Para ver o 3D, a planilha precisa das colunas Cd Prateleira e Cd Reparticao.');
      return;
    }
    setStatus('Montando o almoxarifado…');
    try {
      const THREE = await import('../../vendor/three.bundle.js');
      if (run !== token || !visible()) return;
      scene = createWarehouseScene(stage, { THREE, places: stock.places, maxLevel: stock.maxLevel, onPick: open });
      built = { rows: state.allResults, location: state.locationFilter };
      setStatus('');
      // Busca digitada enquanto a cena montava.
      if (search.value) runSearch();
    } catch {
      stage.replaceChildren();
      setStatus('Não foi possível desenhar o 3D neste navegador. A lista ao lado e a tabela continuam funcionando.');
    }
  }

  search.addEventListener('input', runSearch);
  el('#view3d-home').addEventListener('click', reset);
  el('#view3d-racks').addEventListener('click', event => {
    const button = event.target.closest('[data-view3d-rack]');
    if (button && stock) { search.value = ''; open(button.dataset.view3dRack); }
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('[data-view3d-unmapped]')) { showList('Sem endereço no mapa', stock.unmapped); return; }
    const button = event.target.closest('[data-view3d-item]');
    if (button) ui.openItemPanel(shown[Number(button.dataset.view3dItem)], button);
  });
  // Esc volta à vista inicial (com os detalhes abertos, o Esc fecha só os detalhes).
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && visible() && !el('#item-panel').open && !el('#shortcuts-dialog').open) reset();
  });

  return { render3d, release3d };
}
