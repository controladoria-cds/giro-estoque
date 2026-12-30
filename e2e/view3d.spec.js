import { test, expect } from '@playwright/test';
import { attach } from './helpers.js';

const csv = 'Produto;Codigo;Estoque;Vendas;Cd Prateleira;Cd Reparticao;Valor do estoque\nROLAMENTO;111;5;30;2;I;12,50\nCORREIA;222;3;30;0;A;3\nSEM SALDO;333;0;30;2;I;0\nSOLTO;444;7;30;0;0;1';

async function open3d(page) {
  await page.goto('./');
  await attach(page, { name: 'dados.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.locator('#view-tabs [data-view="3d"]').click();
  await expect(page.locator('#view3d-stage canvas')).toBeVisible();
}

test('aba 3D: busca, detalhes, estante e Esc', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await open3d(page);
  const list = page.locator('#view3d-list');
  await expect(list).toContainText('3 itens com saldo');
  await expect(list).toContainText('1 sem endereço no mapa');

  await page.locator('#view3d-search').fill('ro');
  await expect(list).toContainText('Digite ao menos 3 caracteres');
  await page.locator('#view3d-search').fill('zzzz');
  await expect(list).toContainText('Nada com saldo para “zzzz”');
  await page.locator('#view3d-search').fill('rolamento');
  await expect(list).toContainText('1 endereço');
  await expect(list).toContainText('111 · 2I');
  await expect(list).toContainText('2,50 un.');
  await expect(page.locator('#view3d-total')).toHaveText(/Valor em estoque: R\$\s16,50/);
  await expect(list.locator('p').first()).toContainText('12,50');
  await list.getByRole('button', { name: /111/ }).click();
  await expect(page.locator('#item-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#item-panel')).toBeHidden();
  await expect(page.locator('#view3d-search')).toHaveValue('rolamento');
  await page.locator('#view3d-home').focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('#view3d-search')).toHaveValue('');

  await page.locator('#view3d-racks').getByRole('button', { name: 'Estante I inteira' }).click();
  await expect(list.locator('h3')).toHaveText('Estante I · 0I a 4I');
  await expect(list).toContainText('1 item com saldo');
  await expect(list).toContainText('111 · 2I');
  await expect(list).not.toContainText('222');
  const levels = page.locator('#view3d-levels');
  await levels.getByRole('button', { name: 'Nível 2, 2I' }).press('Enter');
  await expect(list.locator('h3')).toHaveText(/Endereço 2I/);
  await expect(levels.getByRole('button', { name: 'Nível 2, 2I' })).toHaveAttribute('aria-pressed', 'true');
  await levels.getByRole('button', { name: 'Todos os níveis' }).click();
  await expect(list.locator('h3')).toHaveText('Estante I · 0I a 4I');
  await expect(list).not.toContainText('SEM SALDO', { ignoreCase: true });
  await page.locator('#view3d-home').click();
  await page.locator('.view3d-tag', { hasText: /^A$/ }).click();
  await expect(list.locator('h3')).toHaveText('Estante A · 0A a 4A');
  await expect(list).toContainText('222 · 0A');

  await page.locator('#view-tabs [data-view="items"]').click();
  await expect(page.locator('#view3d-stage canvas')).toHaveCount(0);
  await expect(page.locator('#result-rows')).toBeVisible();
  expect(errors).toEqual([]);
});

test('aba 3D: clicar numa estante abre o endereço e a cena preenche o quadro', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open3d(page);
  const canvas = page.locator('#view3d-stage canvas');
  const frame = await page.locator('.view3d-frame').boundingBox();
  const size = await canvas.boundingBox();
  expect(Math.abs(size.width - frame.width)).toBeLessThan(4);
  // clica na etiqueta da estante A e um pouco abaixo dela, onde está a estante
  const tag = await page.locator('.view3d-tag', { hasText: /^A$/ }).boundingBox();
  await page.mouse.click(tag.x + tag.width / 2, tag.y + tag.height + 40);
  await expect(page.locator('#view3d-list h3')).toHaveText(/Endereço \dA/);
  await page.screenshot({ path: 'test-results/view3d.png' });
});
