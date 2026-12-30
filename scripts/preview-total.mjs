// Tira do valor total do preview 3D os itens que o usuário mandou não contar.
// Uso, sempre depois de gerar o preview: node scripts/preview-total.mjs [arquivo.html]
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2] ?? 'preview-3d.html';
const html = readFileSync(file, 'utf8');
if (html.includes('id="total-ajustado"')) {
  console.log('Total já ajustado:', file);
  process.exit(0);
}
const at = html.lastIndexOf('</body>');
if (at < 0) throw new Error(`Sem </body>: ${file}`);
const extra = `<script id="total-ajustado">
  // Pedido do usuário: filme stretch (460338) e lacre (389329) ficam fora do valor total.
  (() => {
    const fora = ['460338', '389329'];
    const dados = JSON.parse(document.querySelector('#panel-data').textContent);
    const colunas = dados.sheet.rows[0];
    const codigo = colunas.indexOf('Cd Item'), valor = colunas.indexOf('Vl. Saldo'), saldo = colunas.indexOf('Qtde Atual');
    const numero = v => typeof v === 'number' ? v : Number(String(v).replace(/\\./g, '').replace(',', '.')) || 0;
    const desconto = dados.sheet.rows.filter(r => fora.includes(String(r[codigo])) && numero(r[saldo]) > 0).reduce((s, r) => s + numero(r[valor]), 0);
    let escrito = '';
    new MutationObserver(() => {
      const alvo = document.querySelector('#view3d-total');
      if (!alvo || !alvo.textContent || alvo.textContent === escrito) return;
      const atual = Number(alvo.textContent.replace(/[^0-9,]/g, '').replace(',', '.'));
      escrito = 'Valor em estoque: ' + (atual - desconto).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      alvo.textContent = escrito;
    }).observe(document.documentElement, { childList: true, subtree: true });
  })();
</script>`;
writeFileSync(file, html.slice(0, at) + extra + html.slice(at));
console.log('Total ajustado:', file);
