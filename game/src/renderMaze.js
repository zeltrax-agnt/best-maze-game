// Rendering the maze itself: teal night-stone walls with mossy edges, slate
// floors that warm inside the lantern glow, a mint-gold exit gate with a
// beacon column, brass keys, barred gates, thorn beds, chalk marks, the
// hooded Wardens and the little cartographer with her swinging lantern.
import { TILE_WALL, TILE_GATE, cellCentreTile } from './mazeGenerator.js';
import { cellVisibility, lanternGlowAt, lanternRadius } from './fogAndLantern.js';
import { MAZE_STAGE, PALETTE, mazeOriginFor, roundedRect } from './layoutAndPalette.js';
import { tileVariation } from './seededRandom.js';

function drawBackdrop(ctx, state) {
  const gradient = ctx.createRadialGradient(450, 360, 80, 450, 390, 780);
  gradient.addColorStop(0, '#0e2c3a');
  gradient.addColorStop(0.6, '#081a26');
  gradient.addColorStop(1, PALETTE.night);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);
  // Fireflies / dust motes drifting over the night garden.
  ctx.fillStyle = 'rgba(255,217,138,.5)';
  for (let i = 0; i < 36; i += 1) {
    const x = ((i * 337 + state.elapsed * (6 + (i % 5))) % 900);
    const y = 90 + ((i * 197) % 600) + Math.sin(state.elapsed * 0.9 + i) * 7;
    ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(state.elapsed * 1.4 + i * 1.7));
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function tileVisibility(state, tx, ty) {
  const cx = Math.max(0, Math.min(state.maze.cols - 1, Math.floor(tx / 2)));
  const cy = Math.max(0, Math.min(state.maze.rows - 1, Math.floor(ty / 2)));
  return cellVisibility(state, cx, cy);
}

function drawFloorsAndWalls(ctx, state, origin) {
  const { maze } = state;
  const { tile } = origin;
  // Stage slab under the whole maze.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.6)';
  ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  roundedRect(ctx, origin.x - 10, origin.y - 10, maze.tileCols * tile + 20, maze.tileRows * tile + 20, 16);
  ctx.fillStyle = '#0a1f2c';
  ctx.fill();
  ctx.restore();

  for (let ty = 0; ty < maze.tileRows; ty += 1) {
    for (let tx = 0; tx < maze.tileCols; tx += 1) {
      const px = origin.x + tx * tile;
      const py = origin.y + ty * tile;
      const visibility = tileVisibility(state, tx, ty);
      const glow = lanternGlowAt(state, tx + 0.5, ty + 0.5);
      const kind = maze.tiles[ty * maze.tileCols + tx];
      if (kind === TILE_WALL) {
        const v = tileVariation(tx, ty, 3);
        // Walls are the dark stone; corridors are the lit path between them.
        const base = visibility === 2 ? '#1a4256' : visibility === 1 ? '#123240' : '#0c2534';
        ctx.fillStyle = base;
        roundedRect(ctx, px + 0.5, py + 0.5, tile - 1, tile - 1, Math.min(5, tile * 0.22));
        ctx.fill();
        // Bright hedge-top edge so the wall network reads instantly.
        ctx.fillStyle = visibility === 0 ? 'rgba(79,174,125,.4)' : 'rgba(120,225,175,.75)';
        ctx.fillRect(px + 2, py + 1.5, tile - 4, Math.max(2, tile * 0.16));
        if (v > 0.72) { // moss tuft
          ctx.fillStyle = visibility === 0 ? 'rgba(79,174,125,.4)' : 'rgba(110,220,150,.85)';
          ctx.beginPath();
          ctx.arc(px + tile * (0.25 + v * 0.4), py + tile * 0.3, tile * 0.13, 0, Math.PI * 2);
          ctx.arc(px + tile * 0.62, py + tile * 0.42, tile * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
        if (glow > 0.05) {
          ctx.fillStyle = `rgba(255,179,71,${glow * 0.34})`;
          roundedRect(ctx, px + 0.5, py + 0.5, tile - 1, tile - 1, Math.min(5, tile * 0.22));
          ctx.fill();
        }
      } else {
        const checker = (tx + ty) % 2 === 0;
        ctx.fillStyle = visibility === 2
          ? (checker ? '#3d7f8c' : '#35707f')
          : visibility === 1
            ? (checker ? '#26586b' : '#214f63')
            : (checker ? '#17394e' : '#14334a');
        ctx.fillRect(px, py, tile, tile);
        if (glow > 0.04) {
          ctx.fillStyle = `rgba(255,190,90,${glow * 0.42})`;
          ctx.fillRect(px, py, tile, tile);
        }
        if (tileVariation(tx, ty, 9) > 0.86 && visibility > 0) {
          ctx.fillStyle = 'rgba(220,240,230,.35)';
          ctx.beginPath(); ctx.arc(px + tile * 0.5, py + tile * 0.55, Math.max(1.4, tile * 0.06), 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
}

function drawThornBeds(ctx, state, origin) {
  const { tile } = origin;
  for (const thorn of state.maze.thorns) {
    if (cellVisibility(state, thorn.x, thorn.y) === 0) continue;
    const centre = cellCentreTile(thorn.x, thorn.y);
    const px = origin.x + (centre.tx + 0.5) * tile;
    const py = origin.y + (centre.ty + 0.5) * tile;
    ctx.strokeStyle = '#5d8f4e';
    ctx.lineWidth = Math.max(2, tile * 0.09);
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI * 2 + tileVariation(thorn.x, thorn.y, i) * 0.7;
      const r = tile * (0.55 + tileVariation(thorn.y, thorn.x, i) * 0.4);
      ctx.beginPath();
      ctx.moveTo(px, py + tile * 0.3);
      ctx.quadraticCurveTo(px + Math.cos(angle) * r * 0.6, py - tile * 0.35, px + Math.cos(angle) * r, py + Math.sin(angle) * r * 0.55);
      ctx.stroke();
      ctx.fillStyle = '#c94f6d';
      ctx.beginPath(); ctx.arc(px + Math.cos(angle) * r, py + Math.sin(angle) * r * 0.55, Math.max(2, tile * 0.09), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawLockedGates(ctx, state, origin) {
  const { tile } = origin;
  for (const gate of state.maze.gates) {
    const px = origin.x + gate.tx * tile;
    const py = origin.y + gate.ty * tile;
    const slide = gate.open ? gate.openAnim * tile * 0.92 : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, tile, tile); ctx.clip();
    ctx.fillStyle = '#3a2a16';
    ctx.fillRect(px, py + slide, tile, tile);
    ctx.strokeStyle = '#c9a24d';
    ctx.lineWidth = Math.max(2, tile * 0.11);
    for (let i = 0; i < 4; i += 1) {
      const bx = px + tile * (0.16 + i * 0.23);
      ctx.beginPath(); ctx.moveTo(bx, py + slide); ctx.lineTo(bx, py + tile + slide); ctx.stroke();
    }
    ctx.strokeStyle = '#8a6a2a';
    ctx.beginPath(); ctx.moveTo(px, py + tile * 0.5 + slide); ctx.lineTo(px + tile, py + tile * 0.5 + slide); ctx.stroke();
    ctx.restore();
    if (!gate.open) {
      // Padlock that begs for a brass key.
      const cx = px + tile / 2; const cy = py + tile / 2;
      ctx.fillStyle = PALETTE.keyBrass;
      roundedRect(ctx, cx - tile * 0.2, cy - tile * 0.05, tile * 0.4, tile * 0.34, 3);
      ctx.fill();
      ctx.strokeStyle = PALETTE.keyBrass;
      ctx.lineWidth = Math.max(2, tile * 0.09);
      ctx.beginPath(); ctx.arc(cx, cy - tile * 0.05, tile * 0.15, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#5a3d08';
      ctx.beginPath(); ctx.arc(cx, cy + tile * 0.12, tile * 0.06, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawBrassKey(ctx, px, py, size, bob) {
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.5);
  ctx.shadowColor = 'rgba(255,207,94,.9)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = PALETTE.keyBrass;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath(); ctx.arc(-size * 0.32, 0, size * 0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-size * 0.05, 0); ctx.lineTo(size * 0.62, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(size * 0.42, 0); ctx.lineTo(size * 0.42, size * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(size * 0.62, 0); ctx.lineTo(size * 0.62, size * 0.38); ctx.stroke();
  ctx.restore();
}

function drawPickups(ctx, state, origin) {
  const { tile } = origin;
  const bob = Math.sin(state.elapsed * 3.2) * tile * 0.08;
  for (const key of state.maze.keys) {
    if (key.taken) continue;
    const centre = cellCentreTile(key.x, key.y);
    const px = origin.x + (centre.tx + 0.5) * tile;
    const py = origin.y + (centre.ty + 0.5) * tile;
    const seen = cellVisibility(state, key.x, key.y) > 0;
    ctx.globalAlpha = seen ? 1 : 0.55;
    const halo = ctx.createRadialGradient(px, py, 2, px, py, tile * 1.15);
    halo.addColorStop(0, 'rgba(255,207,94,.55)');
    halo.addColorStop(1, 'rgba(255,207,94,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(px, py, tile * 1.15, 0, Math.PI * 2); ctx.fill();
    drawBrassKey(ctx, px, py, tile * 0.95, bob);
    ctx.globalAlpha = 1;
  }
  const icons = { oil: '🪔', compass: '🧭', chalk: '✎', heart: '♥' };
  const colours = { oil: '#ffb347', compass: '#9fe8ff', chalk: '#f4ecd8', heart: '#ff8fa3' };
  for (const pickup of state.maze.pickups) {
    if (pickup.taken || cellVisibility(state, pickup.x, pickup.y) === 0) continue;
    const centre = cellCentreTile(pickup.x, pickup.y);
    const px = origin.x + (centre.tx + 0.5) * tile;
    const py = origin.y + (centre.ty + 0.5) * tile + bob * 0.7;
    ctx.save();
    ctx.shadowColor = colours[pickup.kind];
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(8,26,38,.85)';
    ctx.beginPath(); ctx.arc(px, py, tile * 0.44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = colours[pickup.kind]; ctx.lineWidth = 2; ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = `${Math.max(13, tile * 0.62)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = colours[pickup.kind];
    ctx.fillText(icons[pickup.kind], px, py + 1);
    ctx.restore();
  }
}

function drawExitGate(ctx, state, origin) {
  const { tile } = origin;
  const centre = cellCentreTile(state.maze.exit.x, state.maze.exit.y);
  const px = origin.x + (centre.tx + 0.5) * tile;
  const py = origin.y + (centre.ty + 0.5) * tile;
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 3.4);
  // Beacon column: the way out is findable from anywhere on the stage.
  const beam = ctx.createLinearGradient(px, py - tile * 4.4, px, py);
  beam.addColorStop(0, 'rgba(77,255,195,0)');
  beam.addColorStop(1, `rgba(77,255,195,${0.34 + pulse * 0.2})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px - tile * 0.16, py - tile * 4.4);
  ctx.lineTo(px + tile * 0.16, py - tile * 4.4);
  ctx.lineTo(px + tile * 0.72, py);
  ctx.lineTo(px - tile * 0.72, py);
  ctx.closePath(); ctx.fill();
  const halo = ctx.createRadialGradient(px, py, 2, px, py, tile * (1.7 + pulse * 0.35));
  halo.addColorStop(0, 'rgba(125,255,212,.75)');
  halo.addColorStop(0.55, 'rgba(77,255,195,.28)');
  halo.addColorStop(1, 'rgba(77,255,195,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(px, py, tile * 2.05, 0, Math.PI * 2); ctx.fill();
  // Stone arch with a mint door of light.
  ctx.save();
  ctx.shadowColor = 'rgba(77,255,195,.95)';
  ctx.shadowBlur = 22 + pulse * 14;
  ctx.fillStyle = '#0c3d33';
  roundedRect(ctx, px - tile * 0.78, py - tile * 0.95, tile * 1.56, tile * 1.9, tile * 0.7);
  ctx.fill();
  const door = ctx.createLinearGradient(px, py - tile, px, py + tile);
  door.addColorStop(0, '#b8ffe6');
  door.addColorStop(0.5, PALETTE.exitMint);
  door.addColorStop(1, '#12b981');
  ctx.fillStyle = door;
  roundedRect(ctx, px - tile * 0.58, py - tile * 0.78, tile * 1.16, tile * 1.72, tile * 0.55);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.exitGold;
  ctx.lineWidth = Math.max(2.5, tile * 0.12);
  roundedRect(ctx, px - tile * 0.78, py - tile * 0.95, tile * 1.56, tile * 1.9, tile * 0.7);
  ctx.stroke();
  // Four-point star + EXIT sign.
  ctx.fillStyle = '#ffffff';
  const star = tile * (0.34 + pulse * 0.07);
  ctx.beginPath();
  ctx.moveTo(px, py - star); ctx.quadraticCurveTo(px, py, px + star, py);
  ctx.quadraticCurveTo(px, py, px, py + star); ctx.quadraticCurveTo(px, py, px - star, py);
  ctx.quadraticCurveTo(px, py, px, py - star);
  ctx.fill();
  ctx.font = `800 ${Math.max(13, tile * 0.58)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4,32,26,.88)';
  const labelW = ctx.measureText('EXIT').width + 16;
  roundedRect(ctx, px - labelW / 2, py + tile * 1.02, labelW, Math.max(19, tile * 0.8), 7);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exitMint; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#c9ffe9';
  ctx.fillText('EXIT', px, py + tile * 1.02 + Math.max(19, tile * 0.8) / 2 + 1);
}

function drawChalkMarksAndWaypoint(ctx, state, origin) {
  const { tile } = origin;
  ctx.strokeStyle = 'rgba(255,255,255,.92)';
  ctx.lineWidth = Math.max(2.5, tile * 0.13);
  ctx.lineCap = 'round';
  for (const mark of state.marks) {
    const px = origin.x + mark.x * tile; const py = origin.y + mark.y * tile;
    const r = tile * 0.22;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }
  if (state.waypoint) {
    const centre = cellCentreTile(state.waypoint.x, state.waypoint.y);
    const px = origin.x + (centre.tx + 0.5) * tile;
    const py = origin.y + (centre.ty + 0.5) * tile;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 5);
    ctx.strokeStyle = PALETTE.lanternCore;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, tile * (0.4 + pulse * 0.18), 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  if (state.compassTimer > 0) {
    const exit = cellCentreTile(state.maze.exit.x, state.maze.exit.y);
    const px = origin.x + state.player.x * tile;
    const py = origin.y + state.player.y * tile;
    const angle = Math.atan2((exit.ty + 0.5) - state.player.y, (exit.tx + 0.5) - state.player.x);
    ctx.save();
    ctx.translate(px, py - tile * 1.15);
    ctx.rotate(angle);
    ctx.fillStyle = '#9fe8ff';
    ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(tile * 0.75, 0); ctx.lineTo(-tile * 0.35, -tile * 0.3); ctx.lineTo(-tile * 0.12, 0); ctx.lineTo(-tile * 0.35, tile * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawWarden(ctx, state, warden, origin) {
  const { tile } = origin;
  const px = origin.x + warden.x * tile;
  const py = origin.y + warden.y * tile;
  const bob = Math.sin(warden.bobPhase) * tile * 0.05;
  const chasing = warden.mode === 'chase';
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.shadowColor = chasing ? 'rgba(255,80,110,.95)' : 'rgba(160,60,90,.7)';
  ctx.shadowBlur = chasing ? 26 : 15;
  // Cloak: a tall hooded bell of deep crimson.
  ctx.fillStyle = PALETTE.wardenCloak;
  ctx.beginPath();
  ctx.moveTo(0, -tile * 0.95);
  ctx.quadraticCurveTo(tile * 0.62, -tile * 0.7, tile * 0.58, tile * 0.62);
  ctx.quadraticCurveTo(tile * 0.3, tile * 0.45, 0, tile * 0.68);
  ctx.quadraticCurveTo(-tile * 0.3, tile * 0.45, -tile * 0.58, tile * 0.62);
  ctx.quadraticCurveTo(-tile * 0.62, -tile * 0.7, 0, -tile * 0.95);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.wardenTrim;
  ctx.lineWidth = Math.max(2, tile * 0.08);
  ctx.beginPath();
  ctx.moveTo(-tile * 0.5, tile * 0.55);
  ctx.quadraticCurveTo(0, tile * 0.78, tile * 0.5, tile * 0.55);
  ctx.stroke();
  // Hood shadow and burning eyes.
  ctx.fillStyle = '#1c0a14';
  ctx.beginPath(); ctx.arc(warden.facing * tile * 0.08, -tile * 0.52, tile * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = chasing ? '#ffd94d' : '#ff8fa3';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(warden.facing * tile * 0.08 - tile * 0.13, -tile * 0.52, Math.max(2.2, tile * 0.07), 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(warden.facing * tile * 0.08 + tile * 0.13, -tile * 0.52, Math.max(2.2, tile * 0.07), 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // Brass master-key ring at its belt.
  ctx.strokeStyle = PALETTE.keyBrass;
  ctx.lineWidth = Math.max(1.8, tile * 0.06);
  ctx.beginPath(); ctx.arc(warden.facing * tile * 0.42, tile * 0.18, tile * 0.14, 0, Math.PI * 2); ctx.stroke();
  if (warden.mode === 'stunned') {
    ctx.fillStyle = '#ffe3a3';
    ctx.font = `700 ${Math.max(14, tile * 0.6)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✦ ✦', 0, -tile * 1.15);
  } else if (chasing) {
    ctx.fillStyle = '#ff4757';
    ctx.font = `900 ${Math.max(17, tile * 0.85)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -tile * 1.22 + Math.sin(state.elapsed * 10) * 2);
  }
  ctx.restore();
}

function drawCartographer(ctx, state, origin) {
  const { tile } = origin;
  const p = state.player;
  const px = origin.x + p.x * tile;
  const py = origin.y + p.y * tile;
  const bob = p.moving ? Math.abs(Math.sin(p.bobPhase)) * tile * 0.09 : Math.sin(state.elapsed * 2.2) * tile * 0.03;
  const squash = 1 - p.squash * 0.16;
  ctx.save();
  if (p.invulnTimer > 0 && Math.floor(state.elapsed * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(px, py + tile * 0.52, tile * 0.42, tile * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(px, py - bob);
  ctx.scale(p.facing * 1.22 * (1 + (1 - squash) * 0.5), 1.22 * squash);
  // Coat.
  ctx.fillStyle = PALETTE.playerCoat;
  ctx.beginPath();
  ctx.moveTo(0, -tile * 0.42);
  ctx.quadraticCurveTo(tile * 0.5, -tile * 0.3, tile * 0.44, tile * 0.55);
  ctx.quadraticCurveTo(0, tile * 0.72, -tile * 0.44, tile * 0.55);
  ctx.quadraticCurveTo(-tile * 0.5, -tile * 0.3, 0, -tile * 0.42);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = PALETTE.playerScarf;
  roundedRect(ctx, -tile * 0.3, -tile * 0.44, tile * 0.62, tile * 0.22, tile * 0.1);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-tile * 0.28, -tile * 0.3);
  ctx.quadraticCurveTo(-tile * 0.72, -tile * 0.05 + Math.sin(p.bobPhase * 0.7) * tile * 0.08, -tile * 0.6, tile * 0.28);
  ctx.lineTo(-tile * 0.34, tile * 0.22);
  ctx.closePath(); ctx.fill();
  // Face and wide cartographer's hat.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(tile * 0.05, -tile * 0.58, tile * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#274b5c';
  ctx.beginPath(); ctx.ellipse(0, -tile * 0.78, tile * 0.58, tile * 0.17, -0.06, 0, Math.PI * 2); ctx.fill();
  roundedRect(ctx, -tile * 0.34, -tile * 1.16, tile * 0.68, tile * 0.44, tile * 0.16);
  ctx.fill();
  ctx.fillStyle = PALETTE.keyBrass;
  ctx.fillRect(-tile * 0.34, -tile * 0.86, tile * 0.68, tile * 0.1);
  ctx.fillStyle = '#20303a';
  ctx.beginPath(); ctx.arc(tile * 0.17, -tile * 0.58, Math.max(2, tile * 0.06), 0, Math.PI * 2); ctx.fill();
  // Swinging lantern in the forward hand.
  const swing = Math.sin(p.bobPhase * 0.85) * tile * 0.12;
  const lx = tile * 0.62 + swing; const ly = tile * 0.18;
  ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = Math.max(3, tile * 0.13); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(tile * 0.34, -tile * 0.12); ctx.lineTo(lx, ly - tile * 0.3); ctx.stroke();
  ctx.save();
  ctx.shadowColor = 'rgba(255,179,71,1)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = PALETTE.lanternCore;
  roundedRect(ctx, lx - tile * 0.17, ly - tile * 0.26, tile * 0.34, tile * 0.46, 4);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#7a4d12'; ctx.lineWidth = Math.max(2, tile * 0.07);
  roundedRect(ctx, lx - tile * 0.17, ly - tile * 0.26, tile * 0.34, tile * 0.46, 4);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lx - tile * 0.17, ly - tile * 0.03); ctx.lineTo(lx + tile * 0.17, ly - tile * 0.03); ctx.stroke();
  ctx.restore();
}

function drawLanternLightAndParticles(ctx, state, origin) {
  const { tile } = origin;
  const px = origin.x + state.player.x * tile;
  const py = origin.y + state.player.y * tile;
  const radius = lanternRadius(state) * 2 * tile;
  const glow = ctx.createRadialGradient(px, py, tile * 0.4, px, py, radius);
  glow.addColorStop(0, 'rgba(255,205,110,.34)');
  glow.addColorStop(0.45, 'rgba(255,179,71,.16)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(origin.x + particle.x * tile, origin.y + particle.y * tile, Math.max(2, particle.size * tile), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 19px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const floater of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, floater.life));
    const fx = origin.x + floater.x * tile;
    const fy = origin.y + floater.y * tile;
    ctx.fillStyle = 'rgba(4,20,28,.82)';
    const width = ctx.measureText(floater.text).width + 20;
    roundedRect(ctx, fx - width / 2, fy - 15, width, 30, 9);
    ctx.fill();
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, fx, fy + 1);
  }
  ctx.globalAlpha = 1;
}

/** Draw the whole maze stage (not HUD, chart or screens). */
export function drawMazeStage(ctx, state) {
  drawBackdrop(ctx, state);
  const origin = mazeOriginFor(state.maze);
  ctx.save();
  if (state.shakeTimer > 0) {
    const shake = state.shakeTimer * 14;
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  ctx.beginPath();
  ctx.rect(MAZE_STAGE.x - 4, MAZE_STAGE.y - 4, MAZE_STAGE.width + 8, MAZE_STAGE.height + 8);
  ctx.clip();
  drawFloorsAndWalls(ctx, state, origin);
  drawThornBeds(ctx, state, origin);
  drawChalkMarksAndWaypoint(ctx, state, origin);
  drawLockedGates(ctx, state, origin);
  drawPickups(ctx, state, origin);
  drawExitGate(ctx, state, origin);
  for (const warden of state.wardens) drawWarden(ctx, state, warden, origin);
  drawCartographer(ctx, state, origin);
  drawLanternLightAndParticles(ctx, state, origin);
  ctx.restore();
  if (state.flashTimer > 0) {
    ctx.fillStyle = `rgba(255,60,90,${Math.min(0.32, state.flashTimer * 0.55)})`;
    ctx.fillRect(MAZE_STAGE.x, MAZE_STAGE.y, MAZE_STAGE.width, MAZE_STAGE.height);
  }
  return origin;
}
