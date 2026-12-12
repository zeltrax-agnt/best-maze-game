// The Wardens: hooded hunters who patrol the maze and give chase the moment
// their lantern-sight catches you. They carry master keys (locked gates do
// not stop them), pathfind with breadth-first search, and a catch costs a
// heart plus ten seconds — a wrong turn is never free.
import { cellCentreTile, findCellPath } from './mazeGenerator.js';
import { makeSeededRandom } from './seededRandom.js';

export const WARDEN_SIGHT_CELLS = 6.5;
export const CATCH_PENALTY_SECONDS = 10;

export function spawnWardens(maze, spec, seed) {
  const rng = makeSeededRandom(`${seed}-wardens`);
  return maze.wardenSpawns.map((spawn, i) => {
    const centre = cellCentreTile(spawn.x, spawn.y);
    return {
      x: centre.tx + 0.5, y: centre.ty + 0.5,
      cell: { ...spawn },
      path: [], pathIndex: 0, repathTimer: rng.range(0, 0.4),
      mode: 'patrol', // patrol | chase | stunned
      speed: spec.wardenSpeed * (1 + i * 0.05),
      facing: 1, bobPhase: rng.range(0, Math.PI * 2),
      stunTimer: 0, patrolTarget: null, rng,
    };
  });
}

function playerCell(state) {
  return {
    x: Math.max(0, Math.min(state.maze.cols - 1, Math.floor(state.player.x / 2))),
    y: Math.max(0, Math.min(state.maze.rows - 1, Math.floor(state.player.y / 2))),
  };
}

function wardenCell(warden, maze) {
  return {
    x: Math.max(0, Math.min(maze.cols - 1, Math.floor(warden.x / 2))),
    y: Math.max(0, Math.min(maze.rows - 1, Math.floor(warden.y / 2))),
  };
}

/** Can the Warden see the cartographer? Near, and not through too many walls. */
export function wardenCanSeePlayer(state, warden) {
  const dx = (state.player.x - warden.x) / 2;
  const dy = (state.player.y - warden.y) / 2;
  const dist = Math.hypot(dx, dy);
  if (dist > WARDEN_SIGHT_CELLS) return false;
  if (dist < 2.2) return true;
  const path = findCellPath(state.maze, wardenCell(warden, state.maze), playerCell(state));
  return path !== null && path.length - 1 <= WARDEN_SIGHT_CELLS + 1.5;
}

function choosePatrolTarget(state, warden) {
  const maze = state.maze;
  for (let tries = 0; tries < 12; tries += 1) {
    const target = {
      x: warden.rng.int(0, maze.cols - 1),
      y: warden.rng.int(0, maze.rows - 1),
    };
    const path = findCellPath(maze, wardenCell(warden, maze), target);
    if (path && path.length > 5) return path;
  }
  return [];
}

/**
 * Advance one Warden. Returns 'caught' when it lays a hand on the player.
 * Movement follows cell centres, so it never clips a wall.
 */
export function updateWardenHunter(state, warden, dt) {
  if (warden.stunTimer > 0) {
    warden.stunTimer -= dt;
    warden.mode = 'stunned';
    return null;
  }
  const sees = wardenCanSeePlayer(state, warden);
  warden.mode = sees ? 'chase' : 'patrol';
  warden.repathTimer -= dt;
  if (sees && warden.repathTimer <= 0) {
    warden.path = findCellPath(state.maze, wardenCell(warden, state.maze), playerCell(state)) || [];
    warden.pathIndex = Math.min(1, warden.path.length - 1);
    warden.repathTimer = 0.45;
  } else if (!sees && (warden.path.length === 0 || warden.pathIndex >= warden.path.length)) {
    warden.path = choosePatrolTarget(state, warden);
    warden.pathIndex = Math.min(1, warden.path.length - 1);
  }
  const speed = warden.speed * (sees ? 1.12 : 0.72);
  let remaining = speed * dt;
  while (remaining > 0 && warden.pathIndex < warden.path.length) {
    const cell = warden.path[warden.pathIndex];
    const centre = cellCentreTile(cell.x, cell.y);
    const tx = centre.tx + 0.5; const ty = centre.ty + 0.5;
    const dx = tx - warden.x; const dy = ty - warden.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) { warden.pathIndex += 1; continue; }
    const step = Math.min(dist, remaining);
    warden.x += (dx / dist) * step;
    warden.y += (dy / dist) * step;
    if (Math.abs(dx) > 0.05) warden.facing = dx > 0 ? 1 : -1;
    warden.bobPhase += dt * 9;
    remaining -= step;
    if (step >= dist - 0.001) warden.pathIndex += 1;
  }
  const catchDist = Math.hypot(state.player.x - warden.x, state.player.y - warden.y);
  if (catchDist < 0.85 && state.player.invulnTimer <= 0) return 'caught';
  return null;
}
