export type Mode = "2d" | "3d";
export type Vec3 = [number, number, number];
export type GameStatus = "playing" | "paused" | "clearing" | "over";

export type Piece = {
  name: string;
  color: number;
  cells: Vec3[];
  position: Vec3;
};

export type GameState = {
  mode: Mode;
  width: number;
  height: number;
  depth: number;
  settled: Map<string, number>;
  active: Piece;
  next: Omit<Piece, "position">;
  score: number;
  cleared: number;
  level: number;
  status: GameStatus;
  clearingPlanes: number[];
};

const COLORS = [0x38efff, 0xe5ff42, 0xff4fd8, 0xff8a38, 0x8a7dff, 0x49ff93, 0xff4c5e];

const SHAPES_2D: Array<[string, Vec3[]]> = [
  ["I", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [2, 0, 0]]],
  ["O", [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]]],
  ["T", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [0, 1, 0]]],
  ["S", [[-1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
  ["Z", [[-1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]]],
  ["J", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [-1, 1, 0]]],
  ["L", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]]],
];

const SHAPES_3D: Array<[string, Vec3[]]> = [
  ["BAR", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [2, 0, 0]]],
  ["L3", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]]],
  ["T3", [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [0, 0, 1]]],
  ["STEP", [[-1, 0, 0], [0, 0, 0], [0, 0, 1], [1, 0, 1]]],
  ["TRIPOD", [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]],
  ["SCREW", [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 1, 1]]],
  ["SQUARE", [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]]],
];

export const keyOf = ([x, y, z]: Vec3) => `${x},${y},${z}`;
export const parseKey = (key: string): Vec3 => key.split(",").map(Number) as Vec3;

function randomDefinition(mode: Mode): Omit<Piece, "position"> {
  const shapes = mode === "2d" ? SHAPES_2D : SHAPES_3D;
  const index = Math.floor(Math.random() * shapes.length);
  const [name, cells] = shapes[index];
  return { name, color: COLORS[index], cells: cells.map((cell) => [...cell] as Vec3) };
}

function spawnPosition(mode: Mode): Vec3 {
  return mode === "2d" ? [4, 18, 0] : [1, 8, 1];
}

function withPosition(definition: Omit<Piece, "position">, mode: Mode): Piece {
  return { ...definition, cells: definition.cells.map((cell) => [...cell] as Vec3), position: spawnPosition(mode) };
}

export function createGame(mode: Mode): GameState {
  const active = randomDefinition(mode);
  return {
    mode,
    width: mode === "2d" ? 10 : 4,
    height: mode === "2d" ? 20 : 10,
    depth: mode === "2d" ? 1 : 4,
    settled: new Map(),
    active: withPosition(active, mode),
    next: randomDefinition(mode),
    score: 0,
    cleared: 0,
    level: 1,
    status: "playing",
    clearingPlanes: [],
  };
}

export function absoluteCells(piece: Piece): Vec3[] {
  return piece.cells.map(([x, y, z]) => [x + piece.position[0], y + piece.position[1], z + piece.position[2]]);
}

function collides(state: GameState, piece: Piece): boolean {
  return absoluteCells(piece).some(([x, y, z]) =>
    x < 0 || x >= state.width || y < 0 || y >= state.height || z < 0 || z >= state.depth || state.settled.has(keyOf([x, y, z])),
  );
}

function moved(piece: Piece, delta: Vec3): Piece {
  return { ...piece, position: [piece.position[0] + delta[0], piece.position[1] + delta[1], piece.position[2] + delta[2]] };
}

export function moveGame(state: GameState, delta: Vec3): GameState {
  if (state.status !== "playing") return state;
  const candidate = moved(state.active, delta);
  return collides(state, candidate) ? state : { ...state, active: candidate };
}

function rotateCell([x, y, z]: Vec3, axis: "x" | "y" | "z", direction: 1 | -1): Vec3 {
  if (axis === "x") return direction === 1 ? [x, -z, y] : [x, z, -y];
  if (axis === "y") return direction === 1 ? [z, y, -x] : [-z, y, x];
  return direction === 1 ? [-y, x, z] : [y, -x, z];
}

export function rotateGame(state: GameState, axis: "x" | "y" | "z", direction: 1 | -1): GameState {
  if (state.status !== "playing" || (state.mode === "2d" && axis !== "z")) return state;
  const rotated = { ...state.active, cells: state.active.cells.map((cell) => rotateCell(cell, axis, direction)) };
  const kicks: Vec3[] = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];
  for (const kick of kicks) {
    const candidate = moved(rotated, kick);
    if (!collides(state, candidate)) return { ...state, active: candidate };
  }
  return state;
}

function findFullPlanes(state: GameState, settled: Map<string, number>): number[] {
  const planes: number[] = [];
  for (let y = 0; y < state.height; y += 1) {
    let full = true;
    for (let x = 0; x < state.width && full; x += 1) {
      for (let z = 0; z < state.depth; z += 1) {
        if (!settled.has(keyOf([x, y, z]))) { full = false; break; }
      }
    }
    if (full) planes.push(y);
  }
  return planes;
}

function removePlanes(settled: Map<string, number>, planes: number[]): Map<string, number> {
  const result = new Map<string, number>();
  settled.forEach((color, key) => {
    const [x, y, z] = parseKey(key);
    if (planes.includes(y)) return;
    const shift = planes.filter((plane) => plane < y).length;
    result.set(keyOf([x, y - shift, z]), color);
  });
  return result;
}

function spawnAfterClear(state: GameState, settled: Map<string, number>, count: number): GameState {
  const totalCleared = state.cleared + count;
  const level = 1 + Math.floor(totalCleared / (state.mode === "2d" ? 10 : 4));
  const points = state.mode === "2d"
    ? [0, 100, 300, 500, 800][Math.min(4, count)] * state.level
    : count * count * 500 * state.level;
  const active = withPosition(state.next, state.mode);
  const nextState: GameState = {
    ...state,
    settled,
    active,
    next: randomDefinition(state.mode),
    score: state.score + points,
    cleared: totalCleared,
    level,
    status: "playing",
    clearingPlanes: [],
  };
  return collides(nextState, active) ? { ...nextState, status: "over" } : nextState;
}

function lockPiece(state: GameState): GameState {
  const settled = new Map(state.settled);
  absoluteCells(state.active).forEach((cell) => settled.set(keyOf(cell), state.active.color));
  const clearingPlanes = findFullPlanes(state, settled);
  if (clearingPlanes.length) return { ...state, settled, status: "clearing", clearingPlanes };
  return spawnAfterClear(state, settled, 0);
}

export function finishClear(state: GameState): GameState {
  if (state.status !== "clearing") return state;
  const settled = removePlanes(state.settled, state.clearingPlanes);
  return spawnAfterClear(state, settled, state.clearingPlanes.length);
}

export function tickGame(state: GameState): GameState {
  if (state.status !== "playing") return state;
  const candidate = moved(state.active, [0, -1, 0]);
  return collides(state, candidate) ? lockPiece(state) : { ...state, active: candidate };
}

export function ghostPiece(state: GameState): Piece {
  let ghost = state.active;
  while (!collides(state, moved(ghost, [0, -1, 0]))) ghost = moved(ghost, [0, -1, 0]);
  return ghost;
}

export function hardDrop(state: GameState): GameState {
  if (state.status !== "playing") return state;
  const ghost = ghostPiece(state);
  const distance = state.active.position[1] - ghost.position[1];
  return lockPiece({ ...state, active: ghost, score: state.score + distance * 2 });
}

export function togglePause(state: GameState): GameState {
  if (state.status === "over" || state.status === "clearing") return state;
  return { ...state, status: state.status === "paused" ? "playing" : "paused" };
}
