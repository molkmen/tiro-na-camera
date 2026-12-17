/* Rastreia a orientação do celular (giroscópio) para manter as marcas de bala
   "presas" no mundo quando a câmera gira. Cada marca guarda a direção no espaço;
   a cada quadro ela é projetada de volta para a tela. */
import { Euler, Quaternion, Vector3 } from "three";

const DEG = Math.PI / 180;

export function createTracker() {
  const q = new Quaternion();          // orientação atual da câmera traseira
  const euler = new Euler();
  const q1 = new Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)); // olhar para fora da traseira
  const qz = new Quaternion();
  const zee = new Vector3(0, 0, 1);
  let has = false, lastEvt = 0;
  const HFOV = 67 * DEG;               // campo de visão típico da câmera principal (lado maior)

  function onOrient(e) {
    if (e.alpha == null && e.beta == null) return;
    const orient = (screen.orientation?.angle ?? window.orientation ?? 0) * DEG;
    euler.set((e.beta || 0) * DEG, (e.alpha || 0) * DEG, -(e.gamma || 0) * DEG, "YXZ");
    q.setFromEuler(euler).multiply(q1).multiply(qz.setFromAxisAngle(zee, -orient));
    has = true; lastEvt = performance.now();
  }
  addEventListener("deviceorientation", onOrient, true);

  /* pede permissão no iPhone (precisa ser chamado num toque do usuário) */
  async function requestPermission() {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission)
        await DeviceOrientationEvent.requestPermission();
    } catch { /* sem giroscópio: as marcas ficam fixas na tela */ }
  }

  const focal = (vw, vh) => (Math.max(vw, vh) / 2) / Math.tan(HFOV / 2);

  /* ponto do vídeo (px) -> direção no mundo */
  function toWorld(vx, vy, vw, vh) {
    if (!active()) return null;
    const f = focal(vw, vh);
    return new Vector3((vx - vw / 2) / f, -(vy - vh / 2) / f, -1).normalize().applyQuaternion(q);
  }
  const inv = new Quaternion(), tmp = new Vector3();
  /* direção no mundo -> ponto do vídeo (px), ou null se ficou atrás */
  function toVideo(dir, vw, vh) {
    inv.copy(q).invert();
    tmp.copy(dir).applyQuaternion(inv);
    if (tmp.z > -.05) return null;
    const f = focal(vw, vh);
    return { x: vw / 2 + f * tmp.x / -tmp.z, y: vh / 2 - f * tmp.y / -tmp.z };
  }
  const active = () => has && performance.now() - lastEvt < 1500;
  return { requestPermission, toWorld, toVideo, active };
}
