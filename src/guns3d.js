/* Armas em 3D, visão em primeira pessoa (Three.js).
   Cada arma é montada com peças (caixas arredondadas, cilindros e perfis extrudados)
   e materiais PBR (metal, polímero, madeira) com reflexo de ambiente.
   Unidades em metros. Origem = topo da empunhadura. Frente = -Z, cima = +Y, esquerda = -X. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* Junta todas as peças da arma (e das mãos) por material: de ~150 desenhos por quadro para ~12 */
function mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map();
  group.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  });
  for (const c of [...group.children]) group.remove(c);
  for (const [mat, list] of byMat) {
    const merged = mergeGeometries(list, false);
    list.forEach(g => g.dispose());
    if (merged) { const m = new THREE.Mesh(merged, mat); m.frustumCulled = false; group.add(m); }
  }
}

/* ---------------- Texturas geradas ---------------- */
function woodTexture(repeat) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, "#8a4a1f"); grd.addColorStop(.5, "#6e3613"); grd.addColorStop(1, "#5a2a0c");
  g.fillStyle = grd; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * 128, a = Math.random() * .25 + .05;
    g.strokeStyle = Math.random() < .7 ? `rgba(40,16,4,${a})` : `rgba(200,120,60,${a * .6})`;
    g.lineWidth = Math.random() * 2 + .5; g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3 + (Math.random() - .5) * 1.5);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
function noiseBump() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), d = g.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40);
  return t;
}
function flashTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  g.translate(128, 128);
  for (let i = 0; i < 9; i++) {           // raios
    g.rotate(Math.PI * 2 / 9 + Math.random() * .3);
    const len = 70 + Math.random() * 55;
    const lg = g.createLinearGradient(0, 0, len, 0);
    lg.addColorStop(0, "rgba(255,240,190,1)"); lg.addColorStop(1, "rgba(255,120,20,0)");
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, -9); g.lineTo(len, 0); g.lineTo(0, 9); g.fill();
  }
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 90);
  rg.addColorStop(0, "rgba(255,255,240,1)"); rg.addColorStop(.25, "rgba(255,210,90,.9)"); rg.addColorStop(1, "rgba(255,90,0,0)");
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 90, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- Materiais ---------------- */
function makeMaterials() {
  const bump = noiseBump();
  const std = o => new THREE.MeshStandardMaterial(o);
  return {
    black:  std({ color: 0x1e1f22, metalness: .75, roughness: .38 }),
    slide:  std({ color: 0x2b2d31, metalness: .85, roughness: .28 }),
    steel:  std({ color: 0xd0d4da, metalness: 1, roughness: .18 }),
    blued:  std({ color: 0x1b2027, metalness: .9, roughness: .25 }),
    dark:   std({ color: 0x0b0b0c, metalness: .4, roughness: .6 }),
    poly:   std({ color: 0x1a1a1c, metalness: 0, roughness: .72, bumpMap: bump, bumpScale: .6 }),
    tan:    std({ color: 0x8d7b58, metalness: 0, roughness: .82, bumpMap: bump, bumpScale: .5 }),
    olive:  std({ color: 0x566240, metalness: 0, roughness: .8, bumpMap: bump, bumpScale: .5 }),
    brass:  std({ color: 0xd0a548, metalness: 1, roughness: .28 }),
    woodX:  std({ map: woodTexture(14), roughness: .5, metalness: 0 }),   // para perfis extrudados (UV em metros)
    woodB:  std({ map: woodTexture(1), roughness: .5, metalness: 0 }),    // para caixas (UV 0..1)
    glove:  std({ color: 0x2a2927, metalness: .05, roughness: .78, bumpMap: bump, bumpScale: .9 }),
    sleeve: std({ color: 0x3c4434, metalness: 0, roughness: 1, bumpMap: bump, bumpScale: 1 }),
    lens:   new THREE.MeshPhysicalMaterial({ color: 0x0d2a44, metalness: .2, roughness: .05, clearcoat: 1, clearcoatRoughness: .02 }),
    glass:  new THREE.MeshPhysicalMaterial({ color: 0x88aacc, metalness: 0, roughness: .05, transparent: true, opacity: .18 }),
    white:  new THREE.MeshBasicMaterial({ color: 0xffffff }),
    red:    new THREE.MeshBasicMaterial({ color: 0xff2020 }),
    green:  new THREE.MeshBasicMaterial({ color: 0x40ff70 }),
  };
}

/* ---------------- Peças ---------------- */
function box(g, w, h, d, mat, x, y, z, r = .0018, rot) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const geo = r > 0.0003 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  g.add(m); return m;
}
/* cilindro ao longo de Z (rBack = raio do lado de trás, rFront = da frente) */
function cyl(g, rBack, rFront, len, mat, x, y, z, seg = 28) {
  const geo = new THREE.CylinderGeometry(rBack, rFront, len, seg);
  geo.rotateX(Math.PI / 2);  // topo (+Y) vira +Z (trás)
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m;
}
function cylY(g, r, h, mat, x, y, z, seg = 24) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.position.set(x, y, z); g.add(m); return m; }
function cylX(g, r, len, mat, x, y, z, seg = 24) { const geo = new THREE.CylinderGeometry(r, r, len, seg); geo.rotateZ(Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }
function ellip(g, rx, ry, rz, mat, x, y, z, rot) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); g.add(m); return m; }
function sphere(g, r, mat, x, y, z) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.position.set(x, y, z); g.add(m); return m; }
function capsule(g, r, len, mat, a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.0001, A.distanceTo(B)), 6, 14), mat);
  m.position.copy(A).add(B).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.add(m); return m;
}
function shapeFrom(pts) {
  const s = new THREE.Shape();
  pts.forEach((p, i) => {
    if (p[0] === "q") s.quadraticCurveTo(p[1], p[2], p[3], p[4]);
    else if (i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]);
  });
  return s;
}
/* perfil lateral (u = para frente, v = para cima) extrudado na largura */
function prof(g, pts, width, mat, x = 0, bevel = .0015, holes) {
  const s = shapeFrom(pts);
  if (holes) for (const h of holes) s.holes.push(shapeFrom(h));
  bevel = Math.min(bevel, width / 2 - 1e-4);
  const geo = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  geo.translate(0, 0, -(width - 2 * bevel) / 2);
  geo.rotateY(Math.PI / 2);   // u -> -Z (frente), extrusão -> X
  const m = new THREE.Mesh(geo, mat); m.position.x = x; g.add(m); return m;
}
/* guarda-mato: anel entre u0..u1, abaixo de vTop */
function triggerGuard(g, mat, u0, u1, vTop, depth = .034, width = .014, thick = .0045) {
  const o = [[u1, vTop], [u1 + .003, vTop - depth * .6], ["q", u1 + .001, vTop - depth, u1 - .016, vTop - depth], [u0 + .004, vTop - depth + .002], [u0 - .002, vTop - depth * .45], [u0, vTop]];
  const i = [[u1 - thick, vTop - .001], [u1 - thick + .002, vTop - depth * .6], ["q", u1 - thick, vTop - depth + thick, u1 - .016, vTop - depth + thick], [u0 + .006, vTop - depth + thick + .002], [u0 + thick - .001, vTop - depth * .45], [u0 + thick, vTop - .001]];
  prof(g, o, width, mat, 0, .0012, [i]);
}
function trigger(g, mat, u, vTop) {
  prof(g, [[u, vTop], [u + .006, vTop], ["q", u + .001, vTop - .013, u + .008, vTop - .022], [u + .003, vTop - .023], ["q", u - .006, vTop - .012, u, vTop]], .006, mat, 0, .001);
}

/* ---------------- Mãos (luva tática + manga) ---------------- */
function rightHand(g, M, gy, gz, ang, gripW = .026, gripD = .046) {
  const h = new THREE.Group(); h.position.set(0, gy, gz); h.rotation.x = -ang; g.add(h);
  const sx = gripW / 2;
  // costas da mão (atrás da empunhadura) e palma no lado direito
  ellip(h, gripW / 2 + .012, .046, .014, M.glove, .004, -.014, gripD / 2 + .007);
  ellip(h, .01, .046, gripD / 2 + .006, M.glove, sx + .006, -.014, .004);
  // dedos médio, anelar e mínimo envolvendo a frente
  [-.008, -.03, -.05].forEach((y, i) => {
    const r = .0088 - i * .0006;
    capsule(h, r, 0, M.glove, [sx + .006, y, -gripD / 2 + .004], [sx + .004, y, -gripD / 2 - .004]);
    capsule(h, r, 0, M.glove, [sx + .004, y, -gripD / 2 - .006], [-sx - .004, y, -gripD / 2 - .006]);
    capsule(h, r * .95, 0, M.glove, [-sx - .006, y, -gripD / 2 - .004], [-sx - .007, y + .002, -gripD / 2 + .016]);
  });
  // indicador estendido ao lado da armação (lado direito)
  capsule(h, .0082, 0, M.glove, [sx + .008, .028, -gripD / 2 + .002], [sx + .007, .03, -gripD / 2 - .045]);
  // polegar no lado esquerdo, apontando para a frente
  capsule(h, .0095, 0, M.glove, [-sx - .008, .03, gripD / 2 - .006], [-sx - .009, .034, -gripD / 2 - .01]);
  // pulso e antebraço
  const wrist = new THREE.Vector3(.004, -.075, gripD / 2 + .02);
  h.updateMatrix(); wrist.applyMatrix4(h.matrix);
  capsule(g, .028, 0, M.glove, [wrist.x, wrist.y + .02, wrist.z - .01], [wrist.x + .01, wrist.y - .01, wrist.z + .03]);
  capsule(g, .036, 0, M.sleeve, [wrist.x + .012, wrist.y - .02, wrist.z + .05], [wrist.x + .16, wrist.y - .32, wrist.z + .42]);
  return h;
}
/* mão de apoio da pistola/revólver (por baixo, envolvendo pelo lado esquerdo) */
function supportHandPistol(g, M, gy, gz, ang, gripW = .026, gripD = .046) {
  const h = new THREE.Group(); h.position.set(0, gy, gz); h.rotation.x = -ang; g.add(h);
  const sx = gripW / 2;
  ellip(h, .011, .042, gripD / 2 + .008, M.glove, -sx - .013, -.026, .0);
  [-.012, -.032, -.052].forEach(y => capsule(h, .0092, 0, M.glove, [-sx - .012, y - .006, -gripD / 2 - .013], [sx + .012, y - .006, -gripD / 2 - .013]));
  capsule(h, .0095, 0, M.glove, [-sx - .02, .012, .006], [-sx - .018, .016, -gripD / 2 - .022]);
  const wrist = new THREE.Vector3(-sx - .02, -.07, gripD / 2);
  h.updateMatrix(); wrist.applyMatrix4(h.matrix);
  capsule(g, .028, 0, M.glove, [wrist.x, wrist.y + .02, wrist.z - .01], [wrist.x - .01, wrist.y - .01, wrist.z + .03]);
  capsule(g, .036, 0, M.sleeve, [wrist.x - .012, wrist.y - .02, wrist.z + .05], [wrist.x - .2, wrist.y - .3, wrist.z + .42]);
}
/* mão de apoio sob o guarda-mão (armas longas) */
function supportHandFore(g, M, y, z, w = .048) {
  const sx = w / 2;
  ellip(g, sx + .008, .011, .04, M.glove, -.004, y - .012, z);
  [-.024, 0, .024].forEach(dz => capsule(g, .0088, 0, M.glove, [-sx - .009, y - .01, z + dz], [-sx - .009, y + .026, z + dz - .004]));
  capsule(g, .0095, 0, M.glove, [sx + .008, y - .008, z + .03], [sx + .008, y + .018, z - .015]);
  capsule(g, .03, 0, M.glove, [-.006, y - .03, z + .03], [-.012, y - .05, z + .07]);
  capsule(g, .037, 0, M.sleeve, [-.014, y - .06, z + .09], [-.16, y - .36, z + .5]);
}

/* ---------------- Modelos ---------------- */
function pistol(M) {
  const g = new THREE.Group();
  box(g, .026, .032, .19, M.slide, 0, .024, -.075, .0025);
  for (let i = 0; i < 7; i++) box(g, .0268, .024, .0017, M.dark, 0, .022, .014 - i * .0042, 0);
  box(g, .011, .002, .034, M.dark, -.003, .0405, -.07, 0);
  box(g, .009, .0022, .03, M.steel, -.003, .0405, -.07, 0);
  cyl(g, .0055, .0055, .004, M.dark, 0, .026, -.171);
  box(g, .004, .006, .006, M.dark, 0, .043, -.161, .001); sphere(g, .0013, M.white, 0, .0445, -.1578);
  box(g, .006, .007, .008, M.dark, -.0075, .043, .012, .001); box(g, .006, .007, .008, M.dark, .0075, .043, .012, .001);
  box(g, .009, .004, .008, M.dark, 0, .0415, .012, .001);
  sphere(g, .0012, M.white, -.0075, .0445, .0162); sphere(g, .0012, M.white, .0075, .0445, .0162);
  prof(g, [[-.02, .008], [.165, .008], [.165, -.012], [.07, -.012], [.06, -.009], [.02, -.008], [.012, -.01],
    ["q", -.004, -.06, -.026, -.105], [-.07, -.099], ["q", -.06, -.04, -.046, .0], [-.03, .008]], .0245, M.poly, 0, .0025);
  for (let i = 0; i < 3; i++) box(g, .025, .003, .005, M.dark, 0, -.0125, -.1 - i * .015, 0);
  triggerGuard(g, M.poly, .012, .07, -.009);
  trigger(g, M.dark, .034, -.01);
  prof(g, [[-.026, -.103], [-.072, -.097], [-.074, -.107], [-.027, -.113]], .027, M.dark, 0, .002);
  box(g, .004, .006, .03, M.dark, -.0135, .004, -.03, .001); // trava do ferrolho
  rightHand(g, M, -.045, .036, .3);
  supportHandPistol(g, M, -.045, .036, .3);
  return { g, muzzle: [0, .026, -.176], eject: [.014, .04, -.07], shell: "pistol", view: { pos: [.075, -.105, -.34], rot: [.02, .06, 0] } };
}

function revolver(M) {
  const g = new THREE.Group();
  box(g, .024, .045, .075, M.steel, 0, .016, -.035, .004);
  const cy = cyl(g, .019, .019, .044, M.steel, 0, .016, -.035, 36);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + Math.PI / 6;
    capsule(g, .0042, 0, M.black, [Math.cos(a) * .0175, .016 + Math.sin(a) * .0175, -.025], [Math.cos(a) * .0175, .016 + Math.sin(a) * .0175, -.045]);
  }
  box(g, .016, .008, .062, M.steel, 0, .039, -.035, .003);
  box(g, .014, .006, .008, M.dark, 0, .0445, -.002, .001);
  cyl(g, .0085, .0085, .11, M.steel, 0, .024, -.128);
  box(g, .016, .017, .10, M.steel, 0, .009, -.123, .006);
  box(g, .008, .006, .11, M.steel, 0, .034, -.128, .002);
  for (let i = 0; i < 5; i++) box(g, .0082, .0035, .008, M.black, 0, .0375, -.09 - i * .018, 0);
  box(g, .003, .011, .012, M.steel, 0, .041, -.176, .001); box(g, .0032, .004, .005, M.red, 0, .0445, -.177, 0);
  cyl(g, .0062, .0062, .002, M.dark, 0, .024, -.1835);
  box(g, .007, .016, .01, M.black, 0, .041, .004, .0015, [-.6, 0, 0]);
  box(g, .01, .004, .012, M.black, 0, .049, .011, .0015, [-.25, 0, 0]);
  prof(g, [[.004, .0], ["q", -.006, -.05, -.03, -.096], [-.071, -.091], ["q", -.056, -.04, -.046, .002], [-.03, .012], [.0, .012]], .034, M.woodX, 0, .006);
  triggerGuard(g, M.steel, .0, .06, -.006);
  trigger(g, M.dark, .028, -.007);
  rightHand(g, M, -.045, .035, .35, .034, .044);
  supportHandPistol(g, M, -.045, .035, .35, .034, .044);
  return { g, muzzle: [0, .024, -.186], eject: null, shell: null, view: { pos: [.075, -.105, -.34], rot: [.02, .06, 0] } };
}

function smg(M) {
  const g = new THREE.Group();
  box(g, .04, .055, .30, M.black, 0, .035, -.08, .006);
  box(g, .022, .008, .24, M.dark, 0, .066, -.08, .001);
  for (let i = 0; i < 16; i++) box(g, .0232, .003, .0055, M.black, 0, .0705, .03 - i * .015, 0);
  box(g, .046, .05, .11, M.poly, 0, .03, -.275, .008);
  for (let i = 0; i < 4; i++) box(g, .047, .036, .005, M.dark, 0, .03, -.24 - i * .022, .001);
  cyl(g, .008, .008, .07, M.blued, 0, .035, -.365);
  cyl(g, .012, .012, .045, M.black, 0, .035, -.41);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(.012, .0028, 10, 24), M.black); tor.position.set(0, .088, -.3); g.add(tor);
  box(g, .003, .014, .003, M.dark, 0, .082, -.3, 0);
  box(g, .012, .018, .02, M.black, 0, .075, -.3, .002);
  box(g, .03, .02, .02, M.black, 0, .08, .04, .003);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.006, .002, 8, 18), M.dark); ring.position.set(0, .094, .04); g.add(ring);
  prof(g, [[.095, .01], [.133, .01], ["q", .138, -.08, .165, -.17], [.126, -.176], ["q", .104, -.08, .095, .01]], .022, M.black, 0, .002);
  prof(g, [[.0, .008], [.03, .008], ["q", .02, -.05, .002, -.105], [-.04, -.1], ["q", -.03, -.04, -.02, .008]], .03, M.poly, 0, .004);
  triggerGuard(g, M.poly, .032, .088, .008);
  trigger(g, M.dark, .056, .007);
  cyl(g, .005, .005, .2, M.steel, .013, .05, .17); cyl(g, .005, .005, .2, M.steel, .013, .018, .17);
  box(g, .012, .01, .025, M.dark, -.025, .048, -.2, .002);
  rightHand(g, M, -.045, .014, .28, .03, .042);
  supportHandFore(g, M, .005, -.275, .046);
  return { g, muzzle: [0, .035, -.435], eject: [.022, .045, -.08], shell: "pistol", view: { pos: [.11, -.155, -.28], rot: [.0, .05, 0] } };
}

function rifle(M) {
  const g = new THREE.Group();
  box(g, .034, .05, .235, M.black, 0, .04, -.04, .004);
  prof(g, [[-.06, .016], [.17, .016], [.17, -.025], [.12, -.03], [.06, -.03], [-.05, -.012]], .03, M.black, 0, .002);
  box(g, .048, .052, .36, M.poly, 0, .045, -.337, .006);
  for (let i = 0; i < 6; i++) { box(g, .003, .012, .032, M.dark, -.0242, .042, -.2 - i * .055, .001); box(g, .003, .012, .032, M.dark, .0242, .042, -.2 - i * .055, .001); }
  box(g, .024, .01, .58, M.dark, 0, .075, -.22, .001);
  for (let i = 0; i < 29; i++) box(g, .025, .003, .008, M.black, 0, .0805, .06 - i * .02, 0);
  cyl(g, .0085, .0085, .14, M.blued, 0, .045, -.585);
  cyl(g, .011, .011, .05, M.black, 0, .045, -.68);
  for (let i = 0; i < 3; i++) box(g, .0225, .003, .03, M.dark, 0, .045 + (i - 1) * .006, -.685, 0);
  // mira holográfica com ponto vermelho
  box(g, .028, .01, .05, M.black, 0, .085, -.03, .003);
  box(g, .0035, .026, .034, M.black, -.0135, .103, -.03, .0012); box(g, .0035, .026, .034, M.black, .0135, .103, -.03, .0012);
  box(g, .031, .004, .034, M.black, 0, .117, -.03, .0012);
  box(g, .012, .006, .012, M.black, .016, .09, -.02, .001);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(.023, .022), M.glass); gl.position.set(0, .103, -.045); g.add(gl);
  sphere(g, .0009, M.red, 0, .103, -.046);
  prof(g, [[.09, -.028], [.15, -.028], ["q", .156, -.12, .19, -.22], [.135, -.235], ["q", .1, -.12, .09, -.028]], .024, M.tan, 0, .002);
  for (let i = 0; i < 4; i++) box(g, .0245, .003, .05, M.dark, 0, -.06 - i * .04, .125 + i * .012, 0, [.25 + i * .05, 0, 0]);
  prof(g, [[.0, .0], [.035, .0], ["q", .025, -.06, .002, -.11], [-.04, -.105], ["q", -.03, -.05, -.02, .0]], .03, M.poly, 0, .004);
  triggerGuard(g, M.black, .03, .088, -.012);
  trigger(g, M.dark, .055, -.013);
  box(g, .04, .01, .02, M.dark, 0, .067, .062, .002);
  cyl(g, .016, .016, .16, M.black, 0, .045, .155);
  box(g, .04, .1, .18, M.poly, 0, .015, .28, .01);
  rightHand(g, M, -.05, .013, .3, .03, .042);
  supportHandFore(g, M, .019, -.38, .048);
  return { g, muzzle: [0, .045, -.71], eject: [.019, .045, -.02], shell: "rifle", view: { pos: [.115, -.17, -.26], rot: [.0, .045, 0] } };
}

function shotgun(M) {
  const g = new THREE.Group();
  box(g, .036, .062, .2, M.black, 0, .035, -.05, .005);
  box(g, .002, .02, .06, M.dark, .018, .045, -.05, 0);
  cyl(g, .0115, .0115, .5, M.black, 0, .052, -.4);
  box(g, .006, .005, .5, M.dark, 0, .0655, -.4, .001);
  sphere(g, .0026, M.brass, 0, .07, -.645);
  cyl(g, .0068, .0068, .002, M.dark, 0, .052, -.651);
  cyl(g, .011, .011, .42, M.black, 0, .024, -.36);
  cyl(g, .012, .012, .02, M.black, 0, .024, -.575);
  box(g, .05, .046, .19, M.woodB, 0, .024, -.36, .012);
  for (let i = 0; i < 8; i++) box(g, .0515, .0475, .0035, M.dark, 0, .024, -.29 - i * .02, .006);
  prof(g, [[.0, .066], [.0, .004], ["q", -.02, -.06, -.032, -.1], [-.077, -.095], ["q", -.07, -.05, -.082, -.02], [-.4, -.065], [-.4, .052], [-.06, .066]], .038, M.woodX, 0, .006);
  triggerGuard(g, M.black, .02, .08, .004);
  trigger(g, M.dark, .045, .003);
  rightHand(g, M, -.05, .045, .38, .034, .046);
  supportHandFore(g, M, .0, -.36, .05);
  return { g, muzzle: [0, .052, -.655], eject: [.02, .045, -.05], shell: "shotgun", view: { pos: [.11, -.165, -.27], rot: [.0, .045, 0] } };
}

function sniper(M) {
  const g = new THREE.Group();
  box(g, .05, .05, .4, M.olive, 0, .025, -.3, .008);
  cyl(g, .017, .017, .22, M.black, 0, .046, -.02);
  cyl(g, .012, .009, .55, M.blued, 0, .046, -.405);
  box(g, .03, .03, .06, M.black, 0, .046, -.7, .004);
  for (let i = 0; i < 3; i++) box(g, .031, .02, .008, M.dark, 0, .046, -.685 - i * .015, 0);
  cylX(g, .003, .04, M.steel, .035, .04, .055); sphere(g, .0085, M.black, .058, .03, .055);
  // luneta
  cyl(g, .015, .015, .32, M.black, 0, .108, -.06);
  cyl(g, .015, .027, .08, M.black, 0, .108, -.26);
  const ob = new THREE.Mesh(new THREE.CircleGeometry(.024, 32), M.lens); ob.position.set(0, .108, -.3005); ob.rotation.y = Math.PI; g.add(ob);
  cyl(g, .021, .019, .07, M.black, 0, .108, .135);
  const ey = new THREE.Mesh(new THREE.CircleGeometry(.018, 32), M.lens); ey.position.set(0, .108, .1705); g.add(ey);
  cylY(g, .011, .022, M.black, 0, .132, -.06); cylX(g, .011, .022, M.black, -.024, .108, -.06);
  box(g, .036, .03, .014, M.black, 0, .084, -.14, .003); box(g, .036, .03, .014, M.black, 0, .084, .04, .003);
  box(g, .03, .05, .07, M.black, 0, -.025, -.06, .003);
  prof(g, [[.03, .02], [.0, .0], ["q", -.01, -.06, -.02, -.1], [-.065, -.095], ["q", -.06, -.05, -.075, -.02], [-.45, -.045], [-.45, .05], [-.1, .045], [-.02, .022]], .04, M.olive, 0, .005);
  triggerGuard(g, M.black, .015, .072, .0);
  trigger(g, M.dark, .04, -.001);
  cyl(g, .004, .004, .18, M.steel, -.012, -.006, -.4); cyl(g, .004, .004, .18, M.steel, .012, -.006, -.4);
  rightHand(g, M, -.048, .032, .3, .034, .044);
  supportHandFore(g, M, .0, -.4, .05);
  return { g, muzzle: [0, .046, -.73], eject: [.02, .05, .0], shell: "sniper", view: { pos: [.12, -.185, -.26], rot: [.0, .04, 0] } };
}

const BUILDERS = { pistola: pistol, revolver, smg, fuzil: rifle, escopeta: shotgun, sniper };

/* ---------------- Cena ---------------- */
function smokeTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  for (let i = 0; i < 26; i++) {
    const x = 64 + (Math.random() - .5) * 50, y = 64 + (Math.random() - .5) * 50, r = 14 + Math.random() * 26;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, "rgba(210,210,210,.16)"); rg.addColorStop(1, "rgba(210,210,210,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createGunView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  let quality = "alto";
  const pixelRatio = () => quality === "alto" ? Math.min(devicePixelRatio || 1, 1.5) : 1;
  renderer.setPixelRatio(pixelRatio());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = roomEnv;
  const camera = new THREE.PerspectiveCamera(52, 1, .01, 5);
  const hemi = new THREE.HemisphereLight(0xfff4e8, 0x30363d, 1.1); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-.6, 1.2, .5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xaaccff, .8); rim.position.set(.8, .3, -1); scene.add(rim);

  const M = makeMaterials();
  const guns = {};
  const flashMat = new THREE.SpriteMaterial({ map: flashTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const light = new THREE.PointLight(0xffaa44, 0, .6, 2);
  for (const [k, build] of Object.entries(BUILDERS)) {
    const gun = build(M);
    mergeByMaterial(gun.g);
    const fl = new THREE.Sprite(flashMat); fl.position.set(gun.muzzle[0], gun.muzzle[1], gun.muzzle[2] - .03); fl.visible = false;
    gun.g.add(fl); gun.flash = fl;
    gun.g.visible = false; scene.add(gun.g);
    guns[k] = gun;
  }
  let current = null;

  /* ---- cápsulas ejetadas e fumaça do cano (em espaço de câmera, soltas da arma) ---- */
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xb3201c, roughness: .55 });
  const SHELLS = {
    pistol:  { r: .0048, len: .019, mat: M.brass },
    rifle:   { r: .0048, len: .045, mat: M.brass },
    sniper:  { r: .0065, len: .07,  mat: M.brass },
    shotgun: { r: .0105, len: .06,  mat: hullMat },
  };
  const shellGeo = {};
  for (const [k, v] of Object.entries(SHELLS)) { shellGeo[k] = new THREE.CylinderGeometry(v.r, v.r, v.len, 14); }
  const flying = [];
  const smokeMat = new THREE.SpriteMaterial({ map: smokeTexture(), depthWrite: false, transparent: true });
  const smokes = [];
  const tmpV = new THREE.Vector3();
  let lastShot = -1;

  function spawnShot(gun) {
    gun.g.updateMatrixWorld(true);
    if (gun.shell) {
      const m = new THREE.Mesh(shellGeo[gun.shell], SHELLS[gun.shell].mat);
      tmpV.set(...gun.eject).applyMatrix4(gun.g.matrixWorld); m.position.copy(tmpV);
      m.rotation.set(Math.random() * 3, 0, Math.PI / 2);
      const delay = gun.shell === "shotgun" || gun.shell === "sniper" ? .3 : 0; // bomba/ferrolho ejetam depois
      flying.push({ m, v: new THREE.Vector3(.9 + Math.random() * .5, .9 + Math.random() * .5, .15 + Math.random() * .2),
        w: new THREE.Vector3(Math.random() * 30, Math.random() * 20, Math.random() * 30), t: -delay });
      if (!delay) scene.add(m);
    }
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(smokeMat.clone());
      tmpV.set(gun.muzzle[0], gun.muzzle[1], gun.muzzle[2] - .02).applyMatrix4(gun.g.matrixWorld); sp.position.copy(tmpV);
      sp.material.rotation = Math.random() * 6;
      smokes.push({ sp, t: -i * .05, v: new THREE.Vector3((Math.random() - .5) * .05, .06 + Math.random() * .05, -.05) });
    }
  }
  function stepFx(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt;
      if (f.t < 0) continue;
      if (!f.m.parent) scene.add(f.m);
      f.v.y -= 9.8 * dt; f.m.position.addScaledVector(f.v, dt);
      f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt;
      if (f.t > .9) { scene.remove(f.m); flying.splice(i, 1); }
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i]; s.t += dt;
      if (s.t < 0) continue;
      if (!s.sp.parent) scene.add(s.sp);
      s.sp.position.addScaledVector(s.v, dt);
      const k = s.t / 1.1, sc = .04 + k * .16;
      s.sp.scale.set(sc, sc, sc); s.sp.material.opacity = Math.max(0, .55 * (1 - k));
      if (k >= 1) { scene.remove(s.sp); s.sp.material.dispose(); smokes.splice(i, 1); }
    }
  }

  /* ---- reflexo e luz do ambiente a partir da câmera ---- */
  const envCv = document.createElement("canvas"); envCv.width = 256; envCv.height = 128;
  const envCtx = envCv.getContext("2d", { willReadFrequently: true });
  let envRT = null, lastEnv = 0;
  function updateEnvironment(video) {
    const now = performance.now();
    if (!video || video.readyState < 2 || now - lastEnv < (quality === "alto" ? 4000 : 12000)) return;
    lastEnv = now;
    // panorama aproximado: o quadro da câmera no meio e espelhado nas laterais
    envCtx.drawImage(video, 64, 16, 128, 96);
    envCtx.save(); envCtx.scale(-1, 1);
    envCtx.drawImage(video, -64, 16, 64, 96); envCtx.drawImage(video, -256, 16, 64, 96);
    envCtx.restore();
    envCtx.drawImage(envCv, 0, 16, 256, 1, 0, 0, 256, 16);      // céu/teto
    envCtx.drawImage(envCv, 0, 111, 256, 1, 0, 112, 256, 16);   // chão
    // brilho e cor médios -> intensidade das luzes
    const d = envCtx.getImageData(0, 0, 256, 128).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 64) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    r /= n; g /= n; b /= n;
    const lum = (.2126 * r + .7152 * g + .0722 * b) / 255;
    const k = Math.min(1.25, Math.max(.35, lum * 1.9));
    hemi.color.setRGB(Math.min(1, r / 255 * 1.4 + .3), Math.min(1, g / 255 * 1.4 + .3), Math.min(1, b / 255 * 1.4 + .3));
    hemi.intensity = 1.1 * k; key.intensity = 2.2 * k; rim.intensity = .8 * k;
    const tex = new THREE.CanvasTexture(envCv);
    tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
    const rt = pmrem.fromEquirectangular(tex);
    tex.dispose();
    if (envRT) envRT.dispose();
    envRT = rt; scene.environment = rt.texture;
    scene.environmentIntensity = .9;
  }

  let W0 = 1, H0 = 1;
  function setQuality(q) { quality = q; renderer.setPixelRatio(pixelRatio()); resize(W0, H0); }
  function resize(w, h) {
    W0 = w; H0 = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 66 : 52;   // em retrato abre o campo de visão
    camera.updateProjectionMatrix();
  }

  /* st: {key, recoil, reload(0..1), switching(0..1), flash(0..1), hidden, shot(contador), video} */
  let lastT = performance.now();
  function render(st) {
    const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    const gun = guns[st.key];
    if (current !== gun) { if (current) current.g.visible = false; current = gun; }
    if (!gun) return;
    updateEnvironment(st.video);
    gun.g.visible = !st.hidden;
    const t = now / 1000;
    const [px, py, pz] = gun.view.pos, [rx, ry, rz] = gun.view.rot;
    const portrait = camera.aspect < 1;
    const r = st.reload, sw = st.switching, k = st.recoil;
    gun.g.position.set(
      px * (portrait ? .75 : 1) + Math.sin(t * 1.3) * .0018 + r * .02,
      py + Math.sin(t * 2.1) * .0014 - sw * .25 - r * .05 + k * .004,
      pz + k * .03);
    gun.g.rotation.set(rx + k * .12 + r * .35, ry + Math.sin(t * .9) * .004, rz - r * .55);
    if (st.shot !== undefined && st.shot !== lastShot) { if (lastShot >= 0 && !st.hidden) spawnShot(gun); lastShot = st.shot; }
    stepFx(dt);
    gun.flash.visible = st.flash > 0 && !st.hidden;
    if (st.flash > 0) {
      const s = (.09 + Math.random() * .05) * (st.flashSize || 1);
      gun.flash.scale.set(s, s, s); flashMat.rotation = Math.random() * 6.28; flashMat.opacity = Math.min(1, st.flash * 1.4);
      light.position.set(gun.muzzle[0], gun.muzzle[1] + .02, gun.muzzle[2]);
      if (light.parent !== gun.g) gun.g.add(light);
      light.intensity = 3 * st.flash;
    } else light.intensity = 0;
    if (st.hidden && !flying.length && !smokes.length) { renderer.clear(); return; }
    renderer.render(scene, camera);
  }
  return { resize, render, setQuality };
}
