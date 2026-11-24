// Shared helpers and sample data for the storyboard sketches.
import * as THREE from '../vendor/three/three.module.js';

export { THREE };

// Sample fleet. Every agent, folder and question here is invented for the storyboard.
export const FLEET = [
  { id: 'homelab', name: 'HOMELAB', short: 'HOMELAB', workspaces: [
    { name: 'media', agents: [
      { name: 'subs-fix', state: 'idle', folder: '~/media-tools', since: '2 h' },
    ] },
  ] },
  { id: 'studio', name: 'STUDIO', short: 'STUDIO', workspaces: [
    { name: 'reading-list', agents: [
      { name: 'fetch', state: 'working', folder: '~/reading-list', since: '4 min' },
      { name: 'frontier', state: 'idle', folder: '~/reading-list', since: '31 min' },
    ] },
    { name: 'herdr-world', agents: [
      { name: 'builder', state: 'working', folder: '~/herdr-world', since: '12 min' },
    ] },
  ] },
  { id: 'tower', name: 'TOWER', short: 'TOWER', hub: true, workspaces: [
    { name: 'dotfiles', agents: [
      { name: 'sync-audit', state: 'working', folder: '~/dotfiles', since: '9 min' },
    ] },
    { name: 'library', agents: [
      { name: 'audio-check', state: 'done', folder: '~/library', since: '3 min' },
    ] },
    { name: 'nightly', agents: [
      { name: 'backup', state: 'working', folder: '~/ops', since: '41 min' },
      { name: 'report', state: 'idle', folder: '~/ops', since: '1 h' },
    ] },
  ] },
  { id: 'laptop', name: 'LAPTOP', short: 'LAPTOP', workspaces: [
    { name: 'analytics', agents: [
      { name: 'pricing', state: 'working', folder: '~/analytics', since: '18 min' },
      { name: 'reviewer', state: 'blocked', folder: '~/analytics', since: '6 min',
        question: 'Run git push origin main?',
        options: ['Yes', "Yes, and don't ask again", 'No'] },
    ] },
    { name: 'prompt-audit', agents: [
      { name: 'auditor', state: 'idle', folder: '~/dotfiles', since: '50 min' },
    ] },
  ] },
  { id: 'buildbox', name: 'BUILDBOX', short: 'BUILDBOX', offline: true, workspaces: [] },
];

export const STATE_LABEL = {
  blocked: 'NEEDS YOU',
  done: 'FINISHED',
  working: 'WORKING',
  idle: 'STANDING BY',
  offline: 'NO SERVICE',
};

const STATE_RANK = { blocked: 0, done: 1, working: 2, idle: 3, offline: 4 };

// One row per agent plus one per unreachable machine, most urgent first.
export function rows() {
  const list = [];
  for (const machine of FLEET) {
    if (machine.offline) {
      list.push({ machine, workspace: null, agent: { name: '', state: 'offline', folder: '', since: '' } });
      continue;
    }
    for (const workspace of machine.workspaces) {
      for (const agent of workspace.agents) list.push({ machine, workspace, agent });
    }
  }
  return list.sort((a, b) => STATE_RANK[a.agent.state] - STATE_RANK[b.agent.state]);
}

export function blockedRow() {
  return rows().find((row) => row.agent.state === 'blocked');
}

export function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? 0.9,
    metalness: o.metal ?? 0,
    flatShading: o.flat ?? true,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.ei ?? 1,
    transparent: o.opacity !== undefined,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}

export function basic(color, o = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: o.opacity !== undefined || !!o.additive,
    opacity: o.opacity ?? 1,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: o.depthWrite ?? !o.additive,
    side: o.side ?? THREE.FrontSide,
    fog: o.fog ?? true,
    toneMapped: o.toneMapped ?? false,
  });
}

export function place(parent, mesh, x = 0, y = 0, z = 0, shadow = true) {
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export function box(parent, w, h, d, material, x, y, z, shadow) {
  return place(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z, shadow);
}

export function cyl(parent, rTop, rBottom, h, material, x, y, z, segments = 12, shadow) {
  return place(parent, new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material), x, y, z, shadow);
}

export function ball(parent, r, material, x, y, z, ws = 14, hs = 10, shadow) {
  return place(parent, new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), material), x, y, z, shadow);
}

export function canvasTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A flat panel of w x h metres whose face is drawn on a canvas.
export function sign(parent, w, h, draw, o = {}) {
  const ppm = o.ppm ?? 96;
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
    fog: o.fog ?? true,
    toneMapped: false,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !o.additive && !o.transparent,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  parent.add(mesh);
  return mesh;
}

let glowTexture = null;

// Soft additive halo for a lamp.
export function glow(parent, color, size, x, y, z, opacity = 1) {
  if (!glowTexture) {
    glowTexture = canvasTex(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.22, 'rgba(255,255,255,0.5)');
      r.addColorStop(0.6, 'rgba(255,255,255,0.1)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    });
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity,
    fog: false,
    toneMapped: false,
  }));
  sprite.scale.set(size, size, 1);
  sprite.position.set(x, y, z);
  parent.add(sprite);
  return sprite;
}

export function text(g, string, x, y, o = {}) {
  g.font = o.font ?? '700 24px sans-serif';
  g.fillStyle = o.color ?? '#000';
  g.textAlign = o.align ?? 'left';
  g.textBaseline = o.base ?? 'alphabetic';
  g.letterSpacing = o.track ?? '0px';
  g.fillText(string, x, y);
  g.letterSpacing = '0px';
}

// Largest font, at or below `size`, that keeps `string` inside `maxWidth`.
export function fitFont(g, string, maxWidth, size, family, weight = 700, track = 0) {
  let px = size;
  for (;;) {
    g.font = `${weight} ${px}px ${family}`;
    g.letterSpacing = `${track}px`;
    const width = g.measureText(string).width;
    g.letterSpacing = '0px';
    if (width <= maxWidth || px <= 8) return `${weight} ${px}px ${family}`;
    px -= 2;
  }
}

export function wrap(g, string, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of string.split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (line && g.measureText(trial).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Blend two CSS hex colours; t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

// Black inverted-hull outline for the flat looks.
export function ink(mesh, thickness = 0.08, color = 0x000000) {
  mesh.geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  mesh.geometry.boundingBox.getSize(size);
  const hull = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false, fog: false }));
  hull.scale.set(
    1 + (2 * thickness) / Math.max(size.x, 0.001),
    1 + (2 * thickness) / Math.max(size.y, 0.001),
    1 + (2 * thickness) / Math.max(size.z, 0.001),
  );
  mesh.add(hull);
  return mesh;
}

export function sun(scene, color, intensity, from, to, span = 80, mapSize = 4096) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...from);
  light.target.position.set(...to);
  light.castShadow = true;
  light.shadow.mapSize.set(mapSize, mapSize);
  light.shadow.camera.left = -span;
  light.shadow.camera.right = span;
  light.shadow.camera.top = span;
  light.shadow.camera.bottom = -span;
  light.shadow.camera.near = 1;
  light.shadow.camera.far = 600;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.06;
  scene.add(light, light.target);
  return light;
}
