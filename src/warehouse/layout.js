// Planta do almoxarifado (vista de cima; z cresce para a parede da frente).
// Estante: x, z, largura, rotação, twoSided (itens dos dois lados) e kind ('bin' caixinhas, 'thin' trilhos).
const WEST = Math.PI / 2;
const EAST = -Math.PI / 2;

export const RACKS = {
  A: { x: -10.8, z: -8.6, width: 5.2 },
  B: { x: -5.4, z: -8.6, width: 5.2 },
  C: { x: 0, z: -8.6, width: 5.2 },
  D: { x: 5.4, z: -8.6, width: 5.2 },
  E: { x: 12, z: -5.6, width: 5.2, turn: EAST },
  F: { x: 12, z: -0.1, width: 5.2, turn: EAST },
  J: { x: -4.6, z: -1.4, width: 6.8, twoSided: true, kind: 'bin' },
  I: { x: 2.3, z: -1.4, width: 6.8, twoSided: true, kind: 'bin' },
  H: { x: -5.6, z: 6, width: 10, turn: Math.PI },
  G: { x: 4.6, z: 6, width: 10, turn: Math.PI },
  Z: { x: -16.9, z: -1.4, width: 5.2, turn: WEST, kind: 'thin' },
};

// Lugares no chão. onlyWithStock: some quando vazio.
export const AREAS = {
  Q: { x: 19, z: -4, width: 4.4, depth: 6.4, title: 'Contêiner Q' },
  R: { x: -15, z: -8.4, width: 2.8, depth: 2.6, title: 'Canto R', onlyWithStock: true },
  S: { x: 11.6, z: 6.2, width: 2.8, depth: 2.6, title: 'Canto S', onlyWithStock: true },
};

export const placeTitle = key => AREAS[key]?.title ?? (key.length === 1 ? `Estante ${key}` : `Endereço ${key}`);
