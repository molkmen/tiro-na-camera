/* Roda a IA de reconhecimento do corpo (MediaPipe Pose) fora da tela principal,
   para a câmera e os toques não esperarem por ela. */
importScripts("vendor/vision_bundle.js");
let pose = null;

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    try {
      const fs = await Vision.FilesetResolver.forVisionTasks(m.wasmBase);
      const opts = delegate => ({
        baseOptions: { modelAssetPath: m.model, delegate },
        runningMode: "VIDEO", numPoses: m.numPoses || 1,
        minPoseDetectionConfidence: .35, minPosePresenceConfidence: .35, minTrackingConfidence: .35,
      });
      let delegate = "GPU";
      try { pose = await Vision.PoseLandmarker.createFromOptions(fs, opts("GPU")); }
      catch (err) { delegate = "CPU"; pose = await Vision.PoseLandmarker.createFromOptions(fs, opts("CPU")); }
      postMessage({ type: "ready", delegate });
    } catch (err) {
      postMessage({ type: "error", message: String((err && err.message) || err) });
    }
  } else if (m.type === "frame") {
    const t0 = performance.now();
    let poses = [];
    try {
      const r = pose.detectForVideo(m.bitmap, m.ts);
      poses = (r.landmarks || []).map(l => l.map(p => ({ x: p.x, y: p.y, visibility: p.visibility ?? 1 })));
    } catch (err) { /* quadro ruim: ignora */ }
    m.bitmap.close();
    postMessage({ type: "result", poses, ts: m.ts, cost: performance.now() - t0 });
  }
};
