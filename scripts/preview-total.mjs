// Tira do valor total do preview 3D os itens que o usuário mandou não contar.
// Uso, sempre depois de gerar o preview: node scripts/preview-total.mjs [arquivo.html]
// Pode rodar de novo: o ajuste anterior é substituído, nunca descontado em dobro.
import { readFileSync, writeFileSync } from 'node:fs';

const FORA = ['460338', '389329']; // filme stretch e lacre
const file = process.argv[2] ?? 'preview-3d.html';
const html = readFileSync(file, 'utf8').replace(/<script id="total-ajustado">[\s\S]*?<\/script>/, '');

const data = JSON.parse(html.match(/<script id="panel-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
// O cabeçalho nem sempre é a 1ª linha (há planilha com linha e coluna em branco).
const { rows, headerRow } = data.sheet;
const [code, value, stock] = ['Cd Item', 'Vl. Saldo', 'Qtde Atual'].map(name => {
  const index = rows[headerRow].indexOf(name);
  if (index < 0) throw new Error(`Coluna "${name}" não encontrada: total NÃO ajustado.`);
  return index;
});
const number = v => (typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.')) || 0);
const found = rows.slice(headerRow + 1).filter(row => FORA.includes(String(row[code])) && number(row[stock]) > 0);
const discount = found.reduce((sum, row) => sum + number(row[value]), 0);
const money = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const extra = `<script id="total-ajustado">
  (() => {
    let written = '';
    new MutationObserver(() => {
      const total = document.querySelector('#view3d-total');
      if (!total || !total.textContent || total.textContent === written) return;
      const current = Number(total.textContent.replace(/[^0-9,]/g, '').replace(',', '.'));
      written = 'Valor em estoque: ' + (current - ${discount}).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      total.textContent = written;
    }).observe(document.documentElement, { childList: true, subtree: true });
  })();
</script>`;
const at = html.lastIndexOf('</body>');
if (at < 0) throw new Error(`Sem </body>: ${file}`);
writeFileSync(file, html.slice(0, at) + extra + html.slice(at));
console.log(`Descontado ${money(discount)} (${found.map(row => row[code]).join(', ') || 'nenhum item com saldo'}).`);
