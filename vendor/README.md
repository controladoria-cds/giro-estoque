# vendor/

ExcelJS pré-compilado para funcionar offline (sem CDN):
- `exceljs.min.js` e `exceljs.min.js.map`: biblioteca (v4.4.x).
- `EXCELJS-LICENSE`: licença.

Three.js (aba 3D): `three.bundle.js` + `THREE-LICENSE`, gerados por `node scripts/build-three.mjs` a partir de `scripts/three-entry.js`.

Minificado: não ler nem editar. O build copia estes arquivos para `dist/vendor/`. Atualização do ExcelJS exige substituir o bundle aqui e revisar a auditoria descrita no `README.md` da raiz (`uuid`).
