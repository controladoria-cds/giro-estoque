// Gera o preview-3d.html (só o 3D, em tela cheia, para apresentar) com os dados reais.
// Uso: node scripts/preview-3d.mjs [planilha.xlsx]   (precisa do Chrome; o arquivo fica fora do git)
import { execFileSync, execSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const sheet = resolve(process.argv[2] ?? join(homedir(), 'Downloads', 'Controle de Saldo Almoxarifado (SC_OF_Mov_NF_Frete).xlsx'));
const file = join(root, 'preview-3d.html');
if (!existsSync(sheet)) throw new Error(`Planilha não encontrada: ${sheet}`);

const extra = `<style id="apresentacao">
  /* Nada na tela até a aba 3D abrir (evita a Visão geral piscar). */
  body:not(:has(.shell[data-view="3d"])) { visibility: hidden; }
  :root { --topbar-h: 0px; }
  header, nav.rail, footer, #frame-notice, #data-quality, .view3d-list [data-view3d-unmapped] { display: none !important; }
  .shell, main, #workspace, .workspace, .workspace-main { max-width: none !important; margin: 0 !important; }
  /* Tela cheia: sem o espaço do trilho escondido, para a cena ficar a maior possível. */
  .shell { padding: 0 !important; }
  #view3d { position: fixed; inset: 0; margin: 0 !important; padding: 12px 16px; overflow: auto; align-content: start; }
  .view3d-frame, .view3d-list { height: calc(100vh - 120px) !important; max-height: none !important; }
</style>
<script>
  // Sem ação nem detalhes: a base do preview não tem os dados que os calculam.
  new MutationObserver(() => {
    for (const small of document.querySelectorAll('.view3d-list small')) {
      const partes = small.textContent.split(' · ');
      const fica = partes.filter((parte, i) => i === 0 || parte.startsWith('Local') || parte.startsWith('Dias sem giro'));
      if (fica.length < partes.length) small.textContent = fica.join(' · ');
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  // Sem detalhes, mas o clique no item continua aproximando a câmera.
  const abrirDialogo = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () { if (this.id !== 'item-panel') abrirDialogo.call(this); };
  const abrir = setInterval(() => {
    const aba = document.querySelector('.shell.has-data #view-tabs [data-view="3d"]');
    if (!aba) return;
    clearInterval(abrir);
    aba.click();
    scrollTo(0, 0);
  }, 100);
</script>`;

execSync('npm run build', { cwd: root, stdio: 'ignore' });
const server = spawn(process.execPath, ['scripts/serve-dist.mjs'], { cwd: root, stdio: 'ignore' });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  await new Promise(done => setTimeout(done, 1500));
  const app = await browser.newPage({ viewport: { width: 1440, height: 800 } });
  await app.goto('http://127.0.0.1:4186/giro-estoque/');
  // SNAC0540 mínimo só para abrir o painel; as ações ficam ocultas no preview.
  const snac = 'SC;SC;SC;SC;SC;SC;OF;OF;OF;REC\nCódigo;Situação;Data Criação;Seq.;Cód. Produto;Local Estoque;Codigo;Saldo;Situação OF;Nr NF\n7000001;Compra confirmada;10/10/2026;1;999999;;;;;';
  await app.locator('#purchase-input').setInputFiles({ name: 'REL_SNAC0540.CSV', mimeType: 'text/csv', buffer: Buffer.from(snac) });
  await app.waitForFunction(() => document.querySelector('#purchase-field').dataset.state === 'ok');
  await app.locator('#file-input').setInputFiles(sheet);
  await app.locator('.shell.has-data').waitFor();
  const [download] = await Promise.all([app.waitForEvent('download'), app.evaluate(() => document.querySelector('#generate-panel').click())]);
  await download.saveAs(file);

  const html = readFileSync(file, 'utf8');
  const at = html.lastIndexOf('</body>');
  const early = '<style>body:not(:has(.shell[data-view="3d"])) { visibility: hidden; }</style>';
  writeFileSync(file, (html.slice(0, at) + extra + html.slice(at)).replace('</head>', () => `${early}</head>`));
  execFileSync(process.execPath, ['scripts/preview-total.mjs', file], { cwd: root, stdio: 'inherit' });

  // Confere o arquivo pronto, sem rede.
  const check = await browser.newPage({ viewport: { width: 1440, height: 800 } });
  const errors = [];
  check.on('pageerror', error => errors.push(error.message));
  await check.route(/^https?:/, route => route.abort());
  await check.goto(pathToFileURL(file).href);
  await check.locator('#view3d-stage canvas').waitFor();
  await check.waitForTimeout(1500);
  console.log(await check.locator('#view3d-total').textContent());
  if (errors.length) throw new Error(`Erro na página: ${errors.join('; ')}`);
} finally {
  await browser.close();
  server.kill();
}
