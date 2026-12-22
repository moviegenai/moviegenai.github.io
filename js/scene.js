// HOLLOWMERE — the endless hallway (three.js, all textures procedural)
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

function makeTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

function stains(g, w, h, n, dark = true) {
  for (let i = 0; i < n; i++) {
    const x = rand(0, w), y = rand(0, h), r = rand(10, 90);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? `rgba(${rand(10, 40) | 0},${rand(4, 16) | 0},0,${rand(0.15, 0.5)})` : `rgba(90,0,0,${rand(0.1, 0.35)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawWallpaper(g, w, h) {
  g.fillStyle = '#3d312b'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? 'rgba(0,0,0,.14)' : 'rgba(120,90,70,.07)'; g.fillRect(x, 0, 16, h); }
  g.strokeStyle = 'rgba(160,125,95,.2)'; g.lineWidth = 2;
  for (let y = 0; y < h + 64; y += 64) for (let x = ((y / 64) % 2) * 32; x < w + 32; x += 64) {
    g.beginPath(); g.moveTo(x, y - 15); g.lineTo(x + 10, y); g.lineTo(x, y + 15); g.lineTo(x - 10, y); g.closePath(); g.stroke();
    g.beginPath(); g.arc(x, y, 3, 0, 7); g.stroke();
  }
  stains(g, w, h, 45);
  for (let i = 0; i < 30; i++) {
    const x = rand(0, w);
    g.strokeStyle = `rgba(22,8,4,${rand(0.2, 0.6)})`; g.lineWidth = rand(1, 4);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rand(-3, 3), rand(30, h * 0.8)); g.stroke();
  }
  g.strokeStyle = 'rgba(210,190,170,.14)'; g.lineWidth = 1;
  for (let i = 0; i < 30; i++) { const x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-30, 30), y + rand(-10, 40)); g.stroke(); }
  // peeling tears
  for (let i = 0; i < 6; i++) {
    const x = rand(0, w), y = rand(0, h);
    g.fillStyle = 'rgba(20,14,10,.75)';
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) g.lineTo(x + rand(-40, 40), y + rand(-30, 30));
    g.closePath(); g.fill();
  }
  const gr = g.createLinearGradient(0, h * 0.55, 0, h);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.75)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1a0f0a'; g.fillRect(0, h - 26, w, 26); // skirting board
}

function drawFloor(g, w, h) {
  g.fillStyle = '#2a1c13'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    g.fillStyle = `rgba(${rand(0, 30) | 0},${rand(0, 15) | 0},0,.25)`; g.fillRect(x, 0, 64, h);
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x, 0, 3, h);
    const cut = rand(0, h); g.fillRect(x, cut, 64, 3);
  }
  g.strokeStyle = 'rgba(0,0,0,.25)';
  for (let i = 0; i < 160; i++) { const x = rand(0, w); g.lineWidth = rand(0.5, 1.5); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rand(-6, 6), h / 3, x + rand(-6, 6), h * 0.66, x, h); g.stroke(); }
  stains(g, w, h, 30);
}

function drawCeiling(g, w, h) {
  g.fillStyle = '#1e1714'; g.fillRect(0, 0, w, h);
  stains(g, w, h, 40);
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2;
  for (let i = 0; i < 8; i++) { let x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(-40, 40); y += rand(-40, 40); g.lineTo(x, y); } g.stroke(); }
}

function drawWood(g, w, h) {
  g.fillStyle = '#3a2418'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.3)';
  for (let i = 0; i < 90; i++) { const y = rand(0, h); g.lineWidth = rand(0.5, 2); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + rand(-8, 8), w * 0.66, y + rand(-8, 8), w, y); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(w * 0.12, h * 0.08, w * 0.76, h * 0.36);
  g.fillRect(w * 0.12, h * 0.54, w * 0.76, h * 0.38);
  g.strokeStyle = 'rgba(200,170,130,.12)'; g.lineWidth = 3;
  g.strokeRect(w * 0.12, h * 0.08, w * 0.76, h * 0.36);
  g.strokeRect(w * 0.12, h * 0.54, w * 0.76, h * 0.38);
  // claw marks
  g.strokeStyle = 'rgba(220,200,170,.35)'; g.lineWidth = 2;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(w * 0.3 + k * 14, h * 0.45); g.lineTo(w * 0.36 + k * 16, h * 0.75); g.stroke(); }
}

function drawPortrait(g, w, h) {
  const bg = g.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, h * 0.7);
  bg.addColorStop(0, '#2c2a1e'); bg.addColorStop(1, '#070605');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0b0908';
  g.beginPath(); g.ellipse(w / 2, h * 0.95, w * 0.42, h * 0.32, 0, 0, 7); g.fill();
  const sk = g.createRadialGradient(w / 2, h * 0.36, 4, w / 2, h * 0.4, w * 0.25);
  sk.addColorStop(0, '#d8cfbe'); sk.addColorStop(1, '#6c6255');
  g.fillStyle = sk; g.beginPath(); g.ellipse(w / 2, h * 0.4, w * 0.16, h * 0.17, 0, 0, 7); g.fill();
  g.fillStyle = '#050404';
  g.beginPath(); g.ellipse(w / 2, h * 0.3, w * 0.2, h * 0.13, 0, Math.PI, 0); g.fill();
  g.fillRect(w * 0.3, h * 0.3, w * 0.06, h * 0.35); g.fillRect(w * 0.64, h * 0.3, w * 0.06, h * 0.35);
  g.fillStyle = '#000';
  g.beginPath(); g.ellipse(w * 0.44, h * 0.39, w * 0.035, h * 0.03, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(w * 0.56, h * 0.39, w * 0.035, h * 0.03, 0, 0, 7); g.fill();
  g.fillRect(w * 0.47, h * 0.47, w * 0.06, h * 0.012);
  // scratched-out eyes
  g.strokeStyle = 'rgba(120,0,0,.9)'; g.lineWidth = 3;
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(w * 0.38 + rand(-4, 4), h * 0.36 + k * 3); g.lineTo(w * 0.62 + rand(-4, 4), h * 0.42 - k * 3); g.stroke(); }
  stains(g, w, h, 12);
}

function drawScrawl(text) {
  return (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = `140px "Rubik Wet Paint", Impact, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(125,0,0,.92)';
    g.shadowColor = 'rgba(60,0,0,.8)'; g.shadowBlur = 10;
    g.fillText(text, w / 2, h / 2 - 20);
    const tw = Math.min(w * 0.9, g.measureText(text).width);
    g.shadowBlur = 0;
    for (let i = 0; i < 18; i++) {
      const x = w / 2 + rand(-0.5, 0.5) * tw, y = h / 2 + 25, len = rand(10, 100), lw = rand(2, 6);
      g.fillRect(x, y, lw, len);
      g.beginPath(); g.arc(x + lw / 2, y + len, lw * 0.9, 0, 7); g.fill();
    }
  };
}

function drawFoot(g, w, h) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(40,6,4,.85)';
  g.beginPath(); g.ellipse(w / 2, h * 0.32, w * 0.26, h * 0.2, 0, 0, 7); g.fill(); // heel side (top -> away)
  g.beginPath(); g.ellipse(w / 2 + 2, h * 0.58, w * 0.3, h * 0.2, 0, 0, 7); g.fill();
  const toes = [[0.3, 0.86, 0.09], [0.43, 0.9, 0.075], [0.55, 0.89, 0.065], [0.66, 0.85, 0.055], [0.75, 0.79, 0.045]];
  toes.forEach(([x, y, r]) => { g.beginPath(); g.arc(w * x, h * y, w * r, 0, 7); g.fill(); });
}

function drawGlow(g, w, h) {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.15, 'rgba(255,230,200,.9)');
  gr.addColorStop(0.4, 'rgba(255,60,20,.35)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

function buildFigure() {
  const fig = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9d1c3, roughness: 0.85 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x0c0a0a, roughness: 1, side: THREE.DoubleSide });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });

  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.6, 2.0, 14, 4, true), cloth);
  dress.position.y = 1.0;
  const pos = dress.geometry.attributes.position; // ragged hem
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.9) pos.setY(i, pos.getY(i) + rand(-0.15, 0.1));
  fig.add(dress);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.6, 10), cloth);
  torso.position.y = 2.25; fig.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.32, 8), skin);
  neck.position.y = 2.68; fig.add(neck);

  const head = new THREE.Group();
  head.position.y = 2.95;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), skin);
  skull.scale.set(0.82, 1.28, 0.92); head.add(skull);
  [-0.05, 0.05].forEach(x => {
    const sock = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), black);
    sock.scale.set(1, 1.35, 0.5); sock.position.set(x, 0.03, 0.125); head.add(sock);
  });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), black);
  mouth.scale.set(0.9, 2.4, 0.4); mouth.position.set(0, -0.1, 0.13); head.add(mouth);
  const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.05, 18, 3, true, 0.55, Math.PI * 2 - 1.1), cloth);
  hair.position.y = -0.38; head.add(hair);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), cloth);
  crown.position.y = 0.04; crown.scale.set(1, 1.3, 1.05); head.add(crown);

  // glowing pinprick eyes that pierce the fog
  const glowTex = makeTex(64, 64, drawGlow);
  const eyes = [];
  [-0.05, 0.05].forEach(x => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd8c0, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, 0.035, 0.15); s.scale.setScalar(0.09);
    head.add(s); eyes.push(s);
  });
  fig.add(head);

  const arms = [];
  [-1, 1].forEach(side => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.18, 2.5, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 1.6, 6), skin);
    upper.position.y = -0.8; arm.add(upper);
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.28, 4), skin);
      finger.position.set((f - 1.5) * 0.014, -1.72, 0.01 * f);
      finger.rotation.z = (f - 1.5) * 0.08;
      arm.add(finger);
    }
    arm.rotation.z = side * 0.09;
    fig.add(arm); arms.push(arm);
  });
  return { fig, head, eyes, arms };
}

export async function createScene(canvas, { onFlicker = () => {} } = {}) {
  try { await document.fonts.load('140px "Rubik Wet Paint"'); } catch (e) { /* fallback font */ }
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1 : 1.5));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;

  const scene = new THREE.Scene();
  const FOG = 0x050304;
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.FogExp2(FOG, 0.05);

  const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.05, 100);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 1.6, 1.5);
  scene.add(camera);

  const W = 3.2, H = 3.3, L = 84, Z0 = 4;
  const zc = Z0 - L / 2;

  const wallMat = new THREE.MeshStandardMaterial({ map: makeTex(512, 512, drawWallpaper, L / 3.3, 1), roughness: 0.95 });
  const floorMat = new THREE.MeshStandardMaterial({ map: makeTex(512, 512, drawFloor, 1, L / 4), roughness: 0.7, metalness: 0.05 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: makeTex(256, 256, drawCeiling, 1, L / 3), roughness: 1 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc); scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, zc); scene.add(ceil);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallMat);
  left.rotation.y = Math.PI / 2; left.position.set(-W / 2, H / 2, zc); scene.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallMat);
  right.rotation.y = -Math.PI / 2; right.position.set(W / 2, H / 2, zc); scene.add(right);
  const endMat = new THREE.MeshStandardMaterial({ map: makeTex(512, 512, drawWallpaper), roughness: 1 });
  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), endMat);
  endWall.position.set(0, H / 2, Z0 - L); scene.add(endWall);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), endMat);
  back.rotation.y = Math.PI; back.position.set(0, H / 2, Z0); scene.add(back);

  // doors
  const woodTex = makeTex(256, 512, drawWood);
  const doorMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x140b07, roughness: 1 });
  const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.8, roughness: 0.35 });
  const leakMat = new THREE.MeshBasicMaterial({ color: 0xff2200, fog: false });
  const doorGeo = new THREE.BoxGeometry(0.06, 2.25, 1.0);
  const frameGeo = new THREE.BoxGeometry(0.04, 2.45, 1.25);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1, z = -3 - i * 6.2;
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(side * (W / 2 - 0.02), 1.22, z); scene.add(frame);
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(side * (W / 2 - 0.06), 1.125, z);
    if (i % 4 === 3) { door.rotation.y = side * 0.35; door.position.x -= side * 0.12; } // ajar
    scene.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), brass);
    knob.position.set(side * (W / 2 - 0.12), 1.05, z + 0.38); scene.add(knob);
    if (i % 3 === 1) {
      const leak = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.95), leakMat);
      leak.position.set(side * (W / 2 - 0.1), 0.01, z); scene.add(leak);
    }
  }

  // portraits (opposite walls, between doors)
  const portraitMat = new THREE.MeshStandardMaterial({ map: makeTex(256, 320, drawPortrait), roughness: 0.9 });
  const pframeMat = new THREE.MeshStandardMaterial({ color: 0x3a2a12, metalness: 0.5, roughness: 0.5 });
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? -1 : 1, z = -6.1 - i * 6.2;
    const g = new THREE.Group();
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.82), pframeMat);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.84), portraitMat);
    pic.rotation.y = -side * Math.PI / 2; pic.position.x = -side * 0.03;
    g.add(fr, pic);
    g.position.set(side * (W / 2 - 0.03), 1.75, z);
    g.rotation.x = rand(-0.12, 0.12);
    scene.add(g);
  }

  // blood scrawls on the walls
  ['SHE HUMS', "DON'T LOOK BACK", '40 DAYS', 'LIGHTS ON', 'HUSH', 'SHE IS CLOSER', 'COUNT THE MARKS', 'BEHIND YOU'].forEach((txt, i) => {
    const m = new THREE.MeshStandardMaterial({ map: makeTex(1024, 256, drawScrawl(txt)), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), m);
    const side = i % 2 ? 1 : -1;
    p.rotation.y = -side * Math.PI / 2;
    p.rotation.x = rand(-0.08, 0.08);
    p.position.set(side * (W / 2 - 0.012), rand(1.4, 2.5), -9 - i * 8.3);
    scene.add(p);
  });
  const endScrawl = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshStandardMaterial({ map: makeTex(1024, 256, drawScrawl('SHE SEES YOU')), transparent: true, depthWrite: false }));
  endScrawl.position.set(0, 2.1, Z0 - L + 0.02); scene.add(endScrawl);

  // bare footprints walking toward you
  const footMat = new THREE.MeshStandardMaterial({ map: makeTex(64, 128, drawFoot), transparent: true, depthWrite: false, roughness: 0.3, side: THREE.DoubleSide });
  const FOOTS = 90;
  const feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.27), footMat, FOOTS);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p3 = new THREE.Vector3();
  for (let i = 0; i < FOOTS; i++) {
    const s = i % 2 ? 1 : -1;
    e.set(-Math.PI / 2, 0, rand(-0.12, 0.12) + s * 0.06);
    q.setFromEuler(e);
    sc.set(s, 1, 1);
    p3.set(s * 0.13 + rand(-0.02, 0.02), 0.004, -1 - i * 0.72);
    feet.setMatrixAt(i, m4.compose(p3, q, sc));
  }
  scene.add(feet);

  // lights
  scene.add(new THREE.HemisphereLight(0x3a2c38, 0x0c0606, 0.8));
  const lamps = [];
  const bulbGeo = new THREE.SphereGeometry(0.07, 12, 10);
  const shadeGeo = new THREE.ConeGeometry(0.22, 0.18, 14, 1, true);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x2a1e14, side: THREE.DoubleSide, roughness: 0.8 });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  for (let i = 0; i < 5; i++) {
    const z = -2 - i * 10;
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd8a0 });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat); bulb.position.set(0, H - 0.55, z);
    const shade = new THREE.Mesh(shadeGeo, shadeMat); shade.position.set(0, H - 0.47, z);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4), cordMat); cord.position.set(0, H - 0.2, z);
    const light = new THREE.PointLight(0xffbf80, 18, 14, 1.4);
    light.position.set(0, H - 0.62, z);
    scene.add(bulb, shade, cord, light);
    lamps.push({ light, bulbMat, base: 18, phase: rand(0, 10), bad: i === 1 || i === 3, swing: shade });
  }

  // flashlight
  const flash = new THREE.SpotLight(0xfff0d8, 60, 28, Math.PI / 7, 0.5, 1.2);
  flash.position.set(0.25, -0.25, 0.1);
  camera.add(flash); camera.add(flash.target);
  flash.target.position.set(0, 0, -6);

  // floating dust
  const DUST = mobile ? 600 : 1400;
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { dPos[i * 3] = rand(-1.5, 1.5); dPos[i * 3 + 1] = rand(0, H); dPos[i * 3 + 2] = rand(-60, 4); }
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xbfae98, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(dust);

  // her
  const { fig, head, eyes, arms } = buildFigure();
  scene.add(fig);

  // ---------------- state ----------------
  let targetP = 0, curP = 0, prevP = 0;
  let mx = 0, my = 0, smx = 0, smy = 0;
  let targetDist = 26, figDist = 26;
  let lightsOn = true, flickerUntil = 0, lastFlick = 0, scareUntil = 0, nextTwitch = 0;
  let walk = 0, running = true, matchUntil = 0, dashStart = -1;
  const clock = new THREE.Clock();

  function flicker(ms = 900) {
    const now = performance.now();
    flickerUntil = now + ms; lastFlick = now;
    onFlicker(ms);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
  }
  addEventListener('resize', resize);

  function tick() {
    if (!running) return;
    requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();

    prevP = curP;
    curP += (targetP - curP) * Math.min(1, dt * 2.5);
    const speed = Math.abs(curP - prevP) / Math.max(dt, 1e-4);
    walk += (Math.min(1, speed * 30) - walk) * Math.min(1, dt * 4);

    const camZ = 1.5 - curP * 42;
    smx += (mx - smx) * Math.min(1, dt * 3);
    smy += (my - smy) * Math.min(1, dt * 3);
    const scaring = now < scareUntil;
    const shake = scaring ? 0.04 : 0;
    camera.position.set(Math.sin(t * 4.5) * 0.02 * walk + rand(-shake, shake), 1.6 + Math.abs(Math.sin(t * 9)) * 0.035 * walk + Math.sin(t * 0.9) * 0.01 + rand(-shake, shake), camZ);
    camera.rotation.y = -smx * 0.22 + Math.sin(t * 0.37) * 0.01;
    camera.rotation.x = -smy * 0.1;
    camera.rotation.z = Math.sin(t * 4.5) * 0.004 * walk;
    flash.target.position.set(smx * 1.6, -smy * 1.2 - 0.4, -6);

    // lights
    const flickering = now < flickerUntil;
    let f = lightsOn ? 1 : 0;
    if (lightsOn && flickering) f = Math.random() < 0.45 ? 0.03 : rand(0.4, 1.1);
    lamps.forEach(l => {
      let k = f;
      if (l.bad && lightsOn && !flickering) k *= (Math.sin(t * 17 + l.phase) > 0.9 || Math.random() < 0.01) ? 0.1 : 0.85 + 0.15 * Math.sin(t * 2.3 + l.phase);
      l.light.intensity = l.base * k;
      l.bulbMat.color.setRGB(1 * k + 0.02, 0.85 * k + 0.01, 0.6 * k);
      l.swing.rotation.z = Math.sin(t * 0.8 + l.phase) * 0.04;
    });
    flash.intensity = scaring ? 120 : lightsOn ? (flickering ? (f > 0.3 ? 60 : 3) : 60) : (now < matchUntil ? 45 : 4);
    flash.color.setHex(lightsOn ? 0xfff0d8 : 0xff8a3a);
    const dark = !lightsOn || (flickering && f < 0.3);

    // she only moves in the dark
    if (dark) figDist = targetDist;
    if (lightsOn && Math.abs(figDist - targetDist) > 2.5 && now - lastFlick > 3800) flicker(rand(600, 1100));
    const showDist = scaring ? 0.85 : figDist;
    fig.position.set(Math.sin(t * 0.21) * 0.25, 0, camZ - showDist);
    if (dashStart >= 0) { // she darts across the hallway
      const k = Math.max(0, (now - dashStart) / 420);
      if (k > 1) dashStart = -1;
      else fig.position.set(-1.3 + k * 2.6, 0, camZ - Math.min(figDist, 5.5));
    }
    fig.rotation.y = Math.atan2(camera.position.x - fig.position.x, camera.position.z - fig.position.z);
    if (t > nextTwitch || scaring) {
      head.rotation.z = rand(-0.55, 0.55); head.rotation.x = rand(-0.15, 0.3);
      nextTwitch = t + (scaring ? 0.05 : rand(0.8, 4));
    }
    arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 0.7 + i) * 0.05; });
    const eyeGlow = dark ? 1 : 0.55;
    eyes.forEach(s => { s.material.opacity = eyeGlow * (0.75 + Math.random() * 0.25); s.scale.setScalar(dark ? 0.13 : 0.09); });

    // dust
    const pa = dGeo.attributes.position.array;
    for (let i = 0; i < DUST; i++) {
      pa[i * 3 + 1] -= dt * (0.03 + (i % 7) * 0.006);
      pa[i * 3] += Math.sin(t * 0.5 + i) * dt * 0.02;
      if (pa[i * 3 + 1] < 0) pa[i * 3 + 1] = H;
    }
    dGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
  }
  tick();

  return {
    setProgress(p) { targetP = Math.max(0, Math.min(1, p)); },
    setMouse(x, y) { mx = x; my = y; },
    setTargetDistance(d) { targetDist = d; },
    getDistance() { return figDist; },
    flicker,
    setLights(on) { lightsOn = on; if (!on) figDist = targetDist; },
    pullCloser(d) { figDist = Math.min(figDist, d); },
    scare(ms = 1100) { scareUntil = performance.now() + ms; },
    match(ms = 1400) { matchUntil = performance.now() + ms; },
    dash() { flicker(700); dashStart = performance.now() + 120; },
    dispose() { running = false; renderer.dispose(); },
  };
}
