import * as THREE from 'three';

export function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/**
 * Render the current view at `scale` × the canvas CSS size (clamped to GPU limits),
 * stamp a small watermark and return a PNG Blob.
 */
export async function exportImage({ renderer, scene, camera, scale = 2, watermark = '', render }) {
  const canvas = renderer.domElement;
  const prevPR = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const gl = renderer.getContext();
  const maxDim = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);
  const s = Math.max(0.5, Math.min(scale, maxDim / size.x, maxDim / size.y));

  renderer.setPixelRatio(s);
  renderer.setSize(size.x, size.y, false);
  (render ? render() : renderer.render(scene, camera));

  // copy synchronously (drawing buffer is not preserved) into a 2D canvas
  const out = document.createElement('canvas');
  out.width = canvas.width; out.height = canvas.height;
  const ctx = out.getContext('2d');
  ctx.drawImage(canvas, 0, 0);

  renderer.setPixelRatio(prevPR);
  renderer.setSize(size.x, size.y, false);
  (render ? render() : renderer.render(scene, camera));

  if (watermark) {
    const fs = Math.round(out.height * 0.022);
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, Helvetica, Arial, sans-serif`;
    const pad = fs * 0.9, tw = ctx.measureText(watermark).width;
    ctx.fillStyle = 'rgba(14,14,14,0.55)';
    const bx = out.width - tw - pad * 2.2, by = out.height - fs - pad * 2.2;
    ctx.beginPath(); ctx.roundRect(bx, by, tw + pad * 1.6, fs + pad * 1.4, fs * 0.6); ctx.fill();
    ctx.fillStyle = '#fbf9f4'; ctx.textBaseline = 'middle';
    ctx.fillText(watermark, bx + pad * 0.8, by + (fs + pad * 1.4) / 2);
  }
  return new Promise((res) => out.toBlob(res, 'image/png'));
}

/** Record a smooth 360° orbit around `center` using canvas.captureStream + MediaRecorder. */
export function recordOrbitVideo({ renderer, camera, controls, center, seconds = 6, fps = 30, render, setRecording, onProgress, beforeFrame, watermark = '' }) {
  const src = renderer.domElement;
  if (!src.captureStream || !window.MediaRecorder) return Promise.reject(new Error('MediaRecorder unsupported'));
  // Each rendered WebGL frame is copied into a 2D canvas which is what we record.
  // This is more reliable across browsers than capturing the WebGL canvas directly
  // (no preserveDrawingBuffer needed) and lets us stamp the watermark into the video.
  const k = Math.min(1, 1920 / src.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(src.width * k / 2) * 2; canvas.height = Math.round(src.height * k / 2) * 2;
  const ctx2d = canvas.getContext('2d');
  const copyFrame = () => {
    ctx2d.drawImage(src, 0, 0, canvas.width, canvas.height);
    if (watermark) {
      const fs = Math.round(canvas.height * 0.024);
      ctx2d.font = `600 ${fs}px ui-sans-serif, system-ui, Helvetica, Arial, sans-serif`;
      ctx2d.fillStyle = 'rgba(251,249,244,0.92)'; ctx2d.textBaseline = 'bottom';
      ctx2d.fillText(watermark, canvas.width - ctx2d.measureText(watermark).width - fs, canvas.height - fs * 0.8);
    }
  };
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  // captureStream(0) + requestFrame() pushes exactly the frames we render (robust in background tabs/headless)
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  const start = camera.position.clone();
  const offset = start.clone().sub(center);
  const radius = Math.hypot(offset.x, offset.z);
  const a0 = Math.atan2(offset.x, offset.z);
  const savedTarget = controls.target.clone();

  return new Promise((resolve, reject) => {
    rec.onstop = () => {
      setRecording?.(false);
      camera.position.copy(start); controls.target.copy(savedTarget); controls.update();
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    rec.onerror = (e) => { setRecording?.(false); reject(e.error || e); };
    setRecording?.(true);
    beforeFrame?.();
    rec.start(250);
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 1000;
      const k = Math.min(1, t / seconds);
      const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const a = a0 + ease * Math.PI * 2 * 0.5; // half orbit reads better than a full spin
      camera.position.set(center.x + Math.sin(a) * radius, start.y, center.z + Math.cos(a) * radius);
      camera.lookAt(center);
      render(); copyFrame();
      onProgress?.(t);
      if (k < 1) requestAnimationFrame(step); else setTimeout(() => rec.stop(), 150);
    };
    step();
  });
}
