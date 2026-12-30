// Cena 3D do almoxarifado. Recebe a biblioteca (vendor/three.bundle.js) e o estoque já agrupado por
// endereço; não conhece regra nem planilha. A cena é parada: as peças são juntadas por material e a
// sombra calculada uma vez; a oclusão de ambiente só entra com a câmera parada (fluidez ao arrastar).
import { AREAS, RACKS } from './layout.js';

const LEVEL = 1.15;
const DEPTH = 1.3;

export function createWarehouseScene(container, { THREE, places, maxLevel, onPick }) {
  const disposables = [];
  const own = thing => { disposables.push(thing); return thing; };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 250);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const labels = new THREE.CSS2DRenderer();
  labels.domElement.className = 'view3d-labels';
  container.replaceChildren(renderer.domElement, labels.domElement);

  const pmrem = own(new THREE.PMREMGenerator(renderer));
  scene.environment = own(pmrem.fromScene(new THREE.RoomEnvironment(), 0.04)).texture;
  scene.environmentIntensity = 0.6;
  const composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new THREE.RenderPass(scene, camera));
  const ao = new THREE.GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({ radius: 0.6, distanceFallOff: 1, thickness: 1, scale: 1.2, samples: 8 });
  ao.blendIntensity = 0.85;
  composer.addPass(ao);
  const output = new THREE.OutputPass();
  composer.addPass(output);
  own(composer); own(ao); own(output);

  const controls = own(new THREE.OrbitControls(camera, renderer.domElement));
  controls.maxPolarAngle = 1.45;
  controls.minDistance = 4;
  controls.maxDistance = 90;
  let dirty = true;
  let pending = false;
  let movedAt = -1e9;
  let fly = null;

  // Só o fundo em volta segue o tema; o almoxarifado mantém as cores.
  const paint = () => {
    scene.background.set(document.documentElement.dataset.theme === 'dark' ? '#2b332f' : '#e4e5e4');
    dirty = true;
  };
  paint();
  const theme = new MutationObserver(paint);
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  const redraw = () => { dirty = true; };
  controls.addEventListener('change', () => { movedAt = performance.now(); redraw(); });

  scene.add(new THREE.HemisphereLight('#ffffff', '#8f8b84', 0.8));
  const sun = own(new THREE.DirectionalLight('#fff3e0', 2.1));
  sun.position.set(-8, 24, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 22, bottom: -22 });
  scene.add(sun);

  // Sorteio com semente fixa: o mesmo estoque desenha sempre igual.
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = list => list[Math.floor(rnd() * list.length)];

  function texture(width, height, draw, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const map = own(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    return map;
  }
  const standard = options => own(new THREE.MeshStandardMaterial({ roughness: 0.8, ...options }));
  const cardboard = (base, labelled) => standard({ roughness: 0.9, map: texture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i += 1) { g.fillStyle = rnd() > 0.5 ? '#0000000c' : '#ffffff0e'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1); }
    g.fillStyle = '#e2cda0aa'; g.fillRect(w / 2 - 15, 0, 30, h * 0.3);
    g.strokeStyle = '#4a321640'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
    if (labelled) {
      g.fillStyle = '#f7f6f2'; g.fillRect(44, 96, 168, 104);
      g.fillStyle = '#1f2326'; g.fillRect(64, 114, 128, 11); g.fillRect(80, 134, 96, 7);
      for (let x = 66; x < 190; x += 5) g.fillRect(x, 156, 1 + rnd() * 3, 30);
    } else {
      g.fillStyle = '#3d2b1690'; g.fillRect(28, 188, 78, 10); g.fillRect(28, 206, 52, 7);
      g.strokeStyle = '#3d2b1690'; g.lineWidth = 4; g.strokeRect(160, 180, 32, 44); g.strokeRect(200, 180, 32, 44);
    }
  }) });
  const CARDS = [cardboard('#b68a57', true), cardboard('#b68a57', false), cardboard('#a57a48', true), cardboard('#c29a66', false), cardboard('#c29a66', true), cardboard('#ae8552', false)];
  const wrap = standard({ roughness: 0.3, map: texture(256, 256, (g, w, h) => {
    g.fillStyle = '#eef0f2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c2c8ce'; g.lineWidth = 3;
    for (let y = 30; y < h; y += 58) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y - 16, 170, y + 18, w, y); g.stroke(); }
    g.fillStyle = '#2b59a6'; g.fillRect(68, 108, 120, 32);
    g.fillStyle = '#fff'; g.fillRect(84, 120, 88, 8);
  }) });
  const ribbed = (base, line, repeatX) => texture(64, 64, g => {
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    const gradient = g.createLinearGradient(0, 0, 20, 0);
    gradient.addColorStop(0, base); gradient.addColorStop(0.5, line); gradient.addColorStop(1, base);
    g.fillStyle = gradient; g.fillRect(0, 0, 20, 64);
  }, repeatX, 1);
  const M = {
    up: standard({ color: '#8b9294', metalness: 0.65, roughness: 0.4 }),
    blue: standard({ color: '#17498f', metalness: 0.35, roughness: 0.42 }),
    beam: standard({ color: '#e2661c', metalness: 0.3, roughness: 0.4 }),
    black: standard({ color: '#1c1e20', metalness: 0.5, roughness: 0.42 }),
    bin: standard({ color: '#26292c', roughness: 0.45 }),
    part: standard({ color: '#c3c9cc', metalness: 0.7, roughness: 0.3 }),
    bag: standard({ color: '#dfe4e6', roughness: 0.2, transparent: true, opacity: 0.85 }),
    bolt: standard({ color: '#d5d8da', metalness: 0.9, roughness: 0.25 }),
    line: standard({ color: '#e5ab17', roughness: 0.6 }),
    wood: standard({ color: '#b5905f' }),
    // Nível sem item: tom apagado, para o olho ir ao que está cheio.
    deckEmpty: standard({ color: '#b9bebf', metalness: 0.4, roughness: 0.55 }),
    beamEmpty: standard({ color: '#c9906a', metalness: 0.3, roughness: 0.5 }),
    faded: standard({ color: '#d3d6d4', roughness: 1 }),
    slab: standard({ color: '#8e918f' }),
    yard: standard({ color: '#a9a59c' }),
    white: standard({ roughness: 0.5, metalness: 0.15, map: ribbed('#f4f5f5', '#c9cecf', 14) }),
    whiteFlat: standard({ color: '#eef0f0', roughness: 0.5, metalness: 0.15 }),
    wall: standard({ roughness: 0.7, map: ribbed('#f1f1ee', '#dcdcd8', 60) }),
    deck: standard({ metalness: 0.5, roughness: 0.45, map: texture(256, 64, (g, w, h) => {
      g.fillStyle = '#b4b9ba'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#80878a'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 3, h);
    }) }),
    floor: standard({ roughness: 0.45, map: texture(512, 512, (g, w, h) => {
      g.fillStyle = '#b6b8b6'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 14000; i += 1) { g.fillStyle = rnd() > 0.5 ? '#0000000b' : '#ffffff10'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      g.strokeStyle = '#00000014'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
    }, 6, 4) }),
  };

  // Peças do cenário: cada uma é um Mesh temporário, juntado por material no fim.
  const parts = [];
  // Endereço das peças em construção: '' é o prédio, 'A' a estrutura da estante, '2A' um nível.
  let owner = '';
  const tags = [];
  const geometries = new Map();
  function geometry(width, height, depth, radius) {
    const key = [width, height, depth, radius].map(n => n.toFixed(3)).join();
    if (!geometries.has(key)) geometries.set(key, radius ? new THREE.RoundedBoxGeometry(width, height, depth, 2, radius) : new THREE.BoxGeometry(width, height, depth));
    return geometries.get(key);
  }
  function add(parent, mesh, cast = true) {
    mesh.castShadow = cast;
    mesh.userData.owner = owner;
    parent.add(mesh);
    parts.push(mesh);
    return mesh;
  }
  function box(parent, width, height, depth, material, x, y, z, radius = 0) {
    const mesh = new THREE.Mesh(geometry(width, height, depth, radius), material);
    mesh.position.set(x, y, z);
    return add(parent, mesh);
  }
  // Com key, a plaqueta é clicável (no teclado, os botões acima da cena fazem o mesmo).
  function label(parent, text, y, key, z = 0) {
    const element = document.createElement(key ? 'button' : 'div');
    element.className = 'view3d-tag';
    element.textContent = text;
    if (key) {
      element.type = 'button';
      element.tabIndex = -1;
      element.addEventListener('click', () => onPick(key));
    }
    const object = new THREE.CSS2DObject(element);
    object.position.set(0, y, z);
    parent.add(object);
    tags.push({ element, owner });
  }
  const plateMaterials = new Map();
  const plateGeometry = new THREE.PlaneGeometry(0.56, 0.28);
  function plate(parent, text, x, y, z, turn) {
    if (!plateMaterials.has(text)) plateMaterials.set(text, own(new THREE.MeshBasicMaterial({ toneMapped: false, map: texture(128, 64, g => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64);
      g.fillStyle = '#1d4f9e'; g.fillRect(0, 0, 128, 9);
      g.fillStyle = '#111'; g.font = '700 44px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 64, 39);
    }) })));
    const mesh = new THREE.Mesh(plateGeometry, plateMaterials.get(text));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    add(parent, mesh, false);
  }

  // Caixas clicáveis (invisíveis até serem marcadas).
  const slots = new Map();
  const hits = [];
  function slot(key, group, width, height, depth, y) {
    const shape = own(new THREE.BoxGeometry(width, height, depth));
    const hit = new THREE.Mesh(shape, own(new THREE.MeshBasicMaterial({ color: '#0f9f70', transparent: true, opacity: 0.2, depthWrite: false })));
    hit.add(new THREE.LineSegments(own(new THREE.EdgesGeometry(shape)), own(new THREE.LineBasicMaterial({ color: '#0a7a55' }))));
    hit.position.y = y + height / 2;
    hit.visible = false;
    hit.userData.key = key;
    group.add(hit);
    hits.push(hit);
    slots.set(key, { hit, group });
  }

  // Volumes ilustrativos: mais saldo, mais caixas (com teto). Não representam tamanho nem quantidade real.
  const units = rows => rows.flatMap(row => Array(Math.min(4, 1 + Math.floor(Math.log2(Math.max(1, row.stock)) / 1.5))).fill(row));
  function openBin(group, width, x, y, z) {
    box(group, width, 0.04, 0.5, M.bin, x, y + 0.02, z);
    box(group, width, 0.26, 0.03, M.bin, x, y + 0.15, z - 0.24);
    for (const side of [-1, 1]) box(group, 0.03, 0.2, 0.5, M.bin, x + side * (width / 2 - 0.015), y + 0.12, z);
    box(group, width, 0.1, 0.03, M.bin, x, y + 0.07, z + 0.24);
    box(group, width * 0.5, 0.07, 0.012, M.whiteFlat, x, y + 0.07, z + 0.262);
    for (let k = 0; k < 3; k += 1) box(group, width * 0.26, 0.07 + rnd() * 0.13, 0.13, pick([M.part, M.bag, CARDS[1], M.part]), x + (rnd() - 0.5) * width * 0.5, y + 0.11, z + (rnd() - 0.5) * 0.26, 0.03);
  }
  function fill(group, width, y, rows, z, kind) {
    // 'line': um volume por item, todos à vista (fileiras do contêiner).
    const line = kind === 'line';
    const items = line ? rows : units(rows);
    const bins = kind === 'bin';
    const count = line ? items.length : Math.min(items.length, Math.floor((width - 0.2) / (bins ? 0.5 : 0.4)));
    if (!count) return;
    const cell = Math.min(bins ? 0.56 : 1.25, (width - 0.2) / count);
    for (let i = 0; i < count; i += 1) {
      const x = -width / 2 + 0.1 + cell * (i + 0.5);
      const boxWidth = cell * (0.84 + rnd() * 0.1);
      const offset = (rnd() - 0.5) * 0.08;
      if (bins) { openBin(group, Math.min(0.46, boxWidth), x, y, z * 1.15); continue; }
      const material = rnd() < 0.13 ? wrap : pick(CARDS);
      const stock = items[i].stock;
      const stack = stock > 20 ? 3 : stock > 4 ? 2 : 1;
      const height = Math.min(0.92 / stack, 0.42 + rnd() * 0.35);
      for (let level = 0; level < stack; level += 1) {
        const pair = boxWidth > 0.8 && rnd() > 0.4;
        for (const dx of pair ? [-boxWidth / 4, boxWidth / 4] : [0]) {
          box(group, pair ? boxWidth / 2 - 0.02 : boxWidth, height - 0.006, 0.6 + rnd() * 0.06, material, x + dx + (rnd() - 0.5) * 0.03, y + height * (level + 0.5), z + offset, 0.025).rotation.y = (rnd() - 0.5) * 0.05;
        }
      }
    }
  }

  // Estante preta estreita de trilhos, com caixas plásticas penduradas (sem níveis de endereço).
  function thinRack(group, key, width) {
    const height = 3.6;
    const depth = 0.46;
    const rails = 14;
    const step = (height - 0.35) / rails;
    const boltShape = own(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8));
    for (const x of [-width / 2, width / 2]) {
      for (const z of [-depth / 2, depth / 2]) {
        box(group, 0.08, height, 0.06, M.black, x, height / 2, z);
        for (let y = 0.3; y < height; y += step * 2) {
          const bolt = new THREE.Mesh(boltShape, M.bolt);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(x, y, z + Math.sign(z) * 0.04);
          add(group, bolt);
        }
      }
    }
    for (let i = 0; i <= rails; i += 1) {
      const y = 0.25 + i * step;
      for (const z of [-depth / 2, depth / 2]) box(group, width, 0.055, 0.025, M.black, 0, y, z);
      for (const x of [-width / 2, width / 2]) box(group, 0.025, 0.045, depth, M.black, x, y, 0);
    }
    box(group, width + 0.08, 0.16, 0.05, M.black, 0, height - 0.06, depth / 2 + 0.02);
    plate(group, key, width * 0.18, height - 0.06, depth / 2 + 0.05, 0);
    slot(key, group, width + 0.1, height, depth + 0.3, 0);
    const columns = Math.floor(width / 0.4);
    const count = Math.min((places.get(key)?.length ?? 0) * 8, columns * 5);
    for (let i = 0; i < count; i += 1) {
      const x = -width / 2 + 0.22 + (i % columns) * (width - 0.44) / (columns - 1);
      const y = 0.27 + [12, 10, 6, 5, 3][Math.floor(i / columns)] * step;
      box(group, 0.34, 0.04, 0.34, M.bin, x, y, 0.3);
      box(group, 0.34, 0.17, 0.03, M.bin, x, y + 0.09, 0.14);
      for (const side of [-1, 1]) box(group, 0.025, 0.13, 0.34, M.bin, x + side * 0.16, y + 0.07, 0.3);
      box(group, 0.34, 0.07, 0.025, M.bin, x, y + 0.05, 0.47);
      box(group, 0.17, 0.045, 0.01, M.whiteFlat, x, y + 0.05, 0.488);
      if (rnd() > 0.35) box(group, 0.2, 0.07 + rnd() * 0.08, 0.2, pick([M.bag, M.part, M.bag]), x, y + 0.09, 0.29, 0.03);
    }
    label(group, key, 0.2, key, depth / 2 + 1);
  }

  function rack(group, letter, { width, twoSided, kind }) {
    const height = (maxLevel + 1) * LEVEL + 0.15;
    const bays = Math.ceil(width / 3.6);
    const post = twoSided ? M.blue : M.up;
    for (let bay = 0; bay <= bays; bay += 1) {
      const x = -width / 2 + bay * width / bays;
      for (const z of [-DEPTH / 2, DEPTH / 2]) {
        box(group, 0.1, height, 0.08, post, x, height / 2, z, 0.012);
        box(group, 0.19, 0.02, 0.17, M.black, x, 0.01, z);
        for (let k = 0; k <= maxLevel; k += 1) box(group, 0.13, 0.2, 0.1, M.beam, x, 0.08 + k * LEVEL, z, 0.012);
      }
      for (let k = 0; k < maxLevel; k += 1) {
        const brace = box(group, 0.028, Math.hypot(DEPTH, LEVEL), 0.028, M.up, x, 0.35 + k * LEVEL + LEVEL / 2, 0);
        brace.rotation.x = (k % 2 ? -1 : 1) * Math.atan(DEPTH / LEVEL);
      }
    }
    for (let level = 0; level <= maxLevel; level += 1) {
      const y = 0.14 + level * LEVEL;
      const key = `${level}${letter}`;
      const rows = places.get(key) ?? [];
      owner = key;
      box(group, width, 0.03, DEPTH - 0.08, rows.length ? M.deck : M.deckEmpty, 0, y, 0);
      for (const z of [-DEPTH / 2, DEPTH / 2]) box(group, width, 0.13, 0.075, rows.length ? M.beam : M.beamEmpty, 0, y - 0.055, z, 0.012);
      for (let bay = 0; bay < bays; bay += 1) {
        const x = -width / 2 + (bay + 0.5) * width / bays;
        plate(group, key, x, y - 0.055, DEPTH / 2 + 0.045, 0);
        if (twoSided) plate(group, key, x, y - 0.055, -DEPTH / 2 - 0.045, Math.PI);
      }
      // A caixa de clique começa abaixo da longarina: clicar na plaqueta abre o próprio nível.
      slot(key, group, width, LEVEL - 0.04, DEPTH + 0.12, y - 0.18);
      // Com dois lados, o sistema não diz qual: as mesmas caixas aparecem dos dois.
      if (twoSided) { fill(group, width, y + 0.02, rows, 0.33, kind); fill(group, width, y + 0.02, rows, -0.33, kind); }
      else fill(group, width, y + 0.02, rows, 0, kind);
    }
    owner = letter;
    // Fileira do fundo: no alto, contra a parede. As outras, no piso à frente, sem cobrir as caixas.
    if (group.position.z < -8) label(group, letter, height + 0.6, letter);
    else label(group, letter, 0.2, letter, (group.rotation.y === Math.PI ? -1 : 1) * (DEPTH / 2 + 1));
  }

  function container3d(group, key, { width, depth }) {
    const height = 2.9;
    box(group, width, height, 0.1, M.white, 0, height / 2, -depth / 2);
    // Laterais baixas: as fileiras encostadas nelas ficam à vista.
    for (const x of [-width / 2, width / 2]) box(group, 0.1, 0.9, depth, M.white, x, 0.45, 0);
    for (const x of [-width / 2, width / 2]) for (const z of [-depth / 2, depth / 2]) box(group, 0.18, height + 0.06, 0.18, M.whiteFlat, x, height / 2, z, 0.02);
    for (const z of [-depth / 2, depth / 2]) box(group, width, 0.14, 0.16, M.whiteFlat, 0, height, z);
    for (const x of [-width / 2, width / 2]) box(group, 0.16, 0.14, depth, M.whiteFlat, x, height, 0);
    box(group, width, 0.14, depth, M.wood, 0, 0.07, 0);
    for (const side of [-1, 1]) {
      const door = new THREE.Group();
      door.position.set(side * width / 2, 0, depth / 2);
      door.rotation.y = side * 2.1;
      group.add(door);
      box(door, width / 2, height - 0.1, 0.07, M.white, -side * width / 4, height / 2, 0);
      for (const at of [0.35, 0.7]) box(door, 0.035, height - 0.3, 0.035, M.up, -side * width / 2 * at, height / 2, 0.06);
    }
    slot(key, group, width, 2.4, depth, 0.14);
  }

  // ambiente
  const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(34, 20.4)), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-1.6, 0, -1.1);
  add(scene, floor, false);
  box(scene, 34, 0.4, 20.4, M.slab, -1.6, -0.21, -1.1);
  box(scene, 34, 3.4, 0.22, M.wall, -1.6, 1.7, -11.35);
  box(scene, 0.22, 3.4, 20.4, M.wall, -18.6, 1.7, -1.1);
  box(scene, 0.22, 0.35, 20.4, M.wall, 15.4, 0.17, -1.1);
  box(scene, 34, 0.2, 0.22, M.wall, -1.6, 0.1, 9.1);
  for (const [width, depth, x, z] of [[19, 0.09, -1.5, -6.6], [19, 0.09, -1.5, -3.2], [19, 0.09, -1.5, 0.4], [19, 0.09, -1.5, 3.9], [0.09, 4.1, 8, -1.4], [0.09, 4.1, -11, -1.4]]) box(scene, width, 0.012, depth, M.line, x, 0.008, z);
  box(scene, 6.6, 0.12, 8.6, M.yard, 19, -0.08, -4).castShadow = false;

  for (const [letter, spec] of Object.entries(RACKS)) {
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);
    group.rotation.y = spec.turn ?? 0;
    scene.add(group);
    owner = letter;
    if (spec.kind === 'thin') thinRack(group, letter, spec.width);
    else rack(group, letter, spec);
  }
  for (const [key, spec] of Object.entries(AREAS)) {
    const rows = places.get(key) ?? [];
    if (spec.onlyWithStock && !rows.length) continue;
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);
    scene.add(group);
    const isContainer = key === 'Q';
    owner = key;
    const { width, depth } = spec;
    if (isContainer) container3d(group, key, spec);
    else {
      for (const [w, d, x, z] of [[width, 0.08, 0, -depth / 2], [width, 0.08, 0, depth / 2], [0.08, depth, -width / 2, 0], [0.08, depth, width / 2, 0]]) box(group, w, 0.012, d, M.line, x, 0.01, z);
      slot(key, group, width, 1.3, depth, 0.02);
    }
    if (isContainer) {
      // Uma fileira em cada lateral; o meio e o fundo ficam livres.
      const half = Math.ceil(rows.length / 2);
      [rows.slice(0, half), rows.slice(half)].forEach((side, index) => {
        const lane = new THREE.Group();
        lane.position.x = (index ? 1 : -1) * (width / 2 - 0.4);
        lane.rotation.y = Math.PI / 2;
        group.add(lane);
        fill(lane, depth - 0.2, 0.15, side, 0, 'line');
      });
    } else {
      const perRow = Math.max(1, Math.floor((width - 0.2) / 0.6));
      for (let line = 0; line < 3; line += 1) fill(group, width - 0.1, 0.03, rows.slice(line * perRow, (line + 1) * perRow), (line - 1) * Math.min(1.4, depth / 3.4));
    }
    label(group, spec.title, isContainer ? 3.7 : 1.9, key);
  }

  // Cena parada: junta as peças por material (poucas chamadas de desenho).
  scene.updateMatrixWorld(true);
  const batches = new Map();
  for (const mesh of parts) {
    const key = `${mesh.material.uuid}${mesh.castShadow}${mesh.userData.owner}`;
    if (!batches.has(key)) batches.set(key, { material: mesh.material, cast: mesh.castShadow, owner: mesh.userData.owner, list: [] });
    const shape = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    batches.get(key).list.push(shape.applyMatrix4(mesh.matrixWorld));
    mesh.removeFromParent();
  }
  const pieces = [];
  for (const { material, cast, owner: address, list } of batches.values()) {
    const merged = new THREE.Mesh(own(THREE.mergeGeometries(list)), material);
    merged.castShadow = cast;
    merged.receiveShadow = true;
    scene.add(merged);
    pieces.push({ mesh: merged, material, owner: address });
    list.forEach(shape => shape.dispose());
  }
  [...geometries.values(), plateGeometry].forEach(shape => shape.dispose());
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  // Extremos do prédio e do contêiner: a vista inicial aproxima até eles quase tocarem o quadro.
  const EDGES = [[-18.6, 0, 9.1], [15.4, 0, 9.1], [-18.6, 2.6, -11.3], [15.4, 2.6, -11.3], [-10.8, 3.9, -8.6], [22.4, 0, 0.8], [21.2, 2.8, -7.2]];

  function home() {
    fly = null;
    const direction = new THREE.Vector3(0.14, 0.8, 0.6).normalize();
    const half = Math.tan(16 * Math.PI / 180);
    const target = controls.target.set(2, 0.6, -0.9);
    const axis = new THREE.Vector3();
    let distance = 50;
    for (let pass = 0; pass < 6; pass += 1) {
      camera.position.copy(target).addScaledVector(direction, distance);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const seen = EDGES.map(point => axis.set(...point).project(camera).toArray());
      const [left, right] = [Math.min(...seen.map(p => p[0])), Math.max(...seen.map(p => p[0]))];
      const [bottom, top] = [Math.min(...seen.map(p => p[1])), Math.max(...seen.map(p => p[1]))];
      // Centraliza o que aparece e corrige a distância pelo lado que aperta primeiro.
      target.addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld, 0), (left + right) / 2 * distance * half * camera.aspect);
      target.addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld, 1), (bottom + top) / 2 * distance * half);
      distance *= Math.max(right - left, top - bottom) / 2 / 0.95;
    }
    camera.position.copy(target).addScaledVector(direction, distance);
    controls.update();
    redraw();
  }

  let marked = [];
  function mark(keys) {
    for (const key of marked) slots.get(key).hit.visible = false;
    marked = keys.filter(key => slots.has(key));
    for (const key of marked) slots.get(key).hit.visible = true;
    // Com seleção, só o escolhido (e a estrutura da estante dele) fica em cor cheia.
    const racks = new Set(marked.map(key => (RACKS[key] || AREAS[key] ? key : key.slice(1))));
    const on = address => !marked.length || !address || marked.includes(address) || racks.has(address);
    for (const piece of pieces) piece.mesh.material = on(piece.owner) ? piece.material : M.faded;
    for (const tag of tags) tag.element.classList.toggle('is-faded', !on(tag.owner));
    redraw();
  }

  // wide: largura da estante, para enquadrar todos os níveis de uma vez.
  function focus(key, wide = 0) {
    const found = slots.get(key);
    if (!found) return;
    const target = found.group.localToWorld(new THREE.Vector3(0, found.hit.position.y, 0));
    // O contêiner é fundo: mirar um pouco à frente enquadra as fileiras inteiras.
    if (key === 'Q') target.z += 1.2;
    const thin = RACKS[key]?.kind === 'thin';
    const front = AREAS[key]
      ? new THREE.Vector3(-0.2, 0.8, 0.7)
      : new THREE.Vector3(0.2, thin ? 0.3 : wide ? 0.9 : 0.82, 0.7).applyAxisAngle(new THREE.Vector3(0, 1, 0), found.group.rotation.y);
    // Quadro estreito: afasta para a estante não sair cortada.
    const distance = (wide ? Math.max(13, wide * 1.7) : thin ? 9 : key === 'Q' ? 15 : 11) * Math.max(1, 1.4 / camera.aspect);
    const position = target.clone().addScaledVector(front.normalize(), distance);
    const from = camera.position.clone();
    const aim = controls.target.clone();
    const started = performance.now();
    const step = amount => {
      camera.position.lerpVectors(from, position, amount);
      controls.target.lerpVectors(aim, target, amount);
      controls.update();
      redraw();
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { step(1); return; }
    fly = now => {
      const k = Math.min(1, (now - started) / 600);
      step(1 - (1 - k) ** 3);
      if (k === 1) fly = null;
    };
  }

  let down = null;
  renderer.domElement.addEventListener('pointerdown', event => { down = [event.clientX, event.clientY]; fly = null; });
  function hitAt(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1), camera);
    return ray.intersectObjects(hits, false)[0];
  }
  renderer.domElement.addEventListener('pointerup', event => {
    if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return;
    const found = hitAt(event);
    if (found) onPick(found.object.userData.key);
  });
  renderer.domElement.addEventListener('pointermove', event => {
    if (!event.buttons) renderer.domElement.style.cursor = hitAt(event) ? 'pointer' : '';
  });

  let sized = false;
  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    composer.setSize(width, height);
    labels.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!sized) { sized = true; home(); }
    redraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  renderer.setAnimationLoop(now => {
    fly?.(now);
    // Em movimento desenha direto; a oclusão entra quando a câmera para.
    const moving = now - movedAt < 180;
    if (dirty) {
      dirty = false;
      if (moving) renderer.render(scene, camera);
      else composer.render();
      pending = moving;
      labels.render(scene, camera);
    } else if (pending && !moving) {
      composer.render();
      pending = false;
    }
  });

  function dispose() {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    theme.disconnect();
    disposables.forEach(thing => thing.dispose?.());
    renderer.dispose();
    renderer.forceContextLoss();
    container.replaceChildren();
  }

  return { mark, focus, home, dispose };
}
