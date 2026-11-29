import * as THREE from 'three';

function createSeededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export interface ProceduralTextureSet {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  ashlarMap: THREE.CanvasTexture;
  ashlarBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

let cachedTextures: ProceduralTextureSet | null = null;

export function getProceduralTextures(maxAnisotropy = 4): ProceduralTextureSet {
  if (cachedTextures) return cachedTextures;

  const rand = createSeededRandom(707);

  // 1. Jerusalem Limestone Cobblestone Road (Albedo + Bump)
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 512;
  cobbleCanvas.height = 512;
  const cCtx = cobbleCanvas.getContext('2d')!;

  const cobbleBumpCanvas = document.createElement('canvas');
  cobbleBumpCanvas.width = 512;
  cobbleBumpCanvas.height = 512;
  const cbCtx = cobbleBumpCanvas.getContext('2d')!;

  // Mortar base
  cCtx.fillStyle = '#8b775b';
  cCtx.fillRect(0, 0, 512, 512);
  cbCtx.fillStyle = '#2a2a2a';
  cbCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      // Warm Jerusalem limestone tints
      const l = 74 + Math.floor(rand() * 14);
      const s = 28 + Math.floor(rand() * 12);
      const hue = 35 + Math.floor(rand() * 8);
      cCtx.fillStyle = `hsl(${hue}, ${s}%, ${l}%)`;
      cCtx.beginPath();
      cCtx.roundRect(x, y, w, h, 8);
      cCtx.fill();

      // Subtle bevel highlight
      cCtx.strokeStyle = 'rgba(255, 245, 224, 0.28)';
      cCtx.lineWidth = 2;
      cCtx.stroke();

      // Bump stone face
      const bVal = 175 + Math.floor(rand() * 55);
      cbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      cbCtx.beginPath();
      cbCtx.roundRect(x, y, w, h, 8);
      cbCtx.fill();
    }
  }

  // Subtle surface grain speckles
  for (let i = 0; i < 1800; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const shade = rand() > 0.5 ? 'rgba(255,248,230,0.12)' : 'rgba(90,70,45,0.12)';
    cCtx.fillStyle = shade;
    cCtx.fillRect(px, py, 2, 2);
  }

  const cobbleMap = new THREE.CanvasTexture(cobbleCanvas);
  cobbleMap.colorSpace = THREE.SRGBColorSpace;
  cobbleMap.wrapS = THREE.RepeatWrapping;
  cobbleMap.wrapT = THREE.RepeatWrapping;
  cobbleMap.repeat.set(2, 5);
  cobbleMap.anisotropy = maxAnisotropy;

  const cobbleBump = new THREE.CanvasTexture(cobbleBumpCanvas);
  cobbleBump.colorSpace = THREE.NoColorSpace;
  cobbleBump.wrapS = THREE.RepeatWrapping;
  cobbleBump.wrapT = THREE.RepeatWrapping;
  cobbleBump.repeat.set(2, 5);
  cobbleBump.anisotropy = maxAnisotropy;

  // 2. Ashlar Jerusalem Wall Masonry (Albedo + Bump)
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;

  const wallBumpCanvas = document.createElement('canvas');
  wallBumpCanvas.width = 512;
  wallBumpCanvas.height = 512;
  const wbCtx = wallBumpCanvas.getContext('2d')!;

  wCtx.fillStyle = '#998261';
  wCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#333333';
  wbCtx.fillRect(0, 0, 512, 512);

  const wRows = 6;
  const wRowH = 512 / wRows;
  for (let r = 0; r < wRows; r++) {
    const wCols = 4;
    const wColW = 512 / wCols;
    const offset = (r % 2) * (wColW * 0.5);
    for (let c = -1; c <= wCols; c++) {
      const x = c * wColW + offset + 4;
      const y = r * wRowH + 4;
      const w = wColW - 8;
      const h = wRowH - 8;

      const l = 70 + Math.floor(rand() * 14);
      const s = 32 + Math.floor(rand() * 10);
      wCtx.fillStyle = `hsl(36, ${s}%, ${l}%)`;
      wCtx.fillRect(x, y, w, h);

      // Chiseled Herodian / Judean ashlar inner border
      wCtx.strokeStyle = 'rgba(110, 86, 56, 0.35)';
      wCtx.lineWidth = 3;
      wCtx.strokeRect(x + 8, y + 8, w - 16, h - 16);

      const bv = 190 + Math.floor(rand() * 45);
      wbCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      wbCtx.fillRect(x, y, w, h);
    }
  }

  const ashlarMap = new THREE.CanvasTexture(wallCanvas);
  ashlarMap.colorSpace = THREE.SRGBColorSpace;
  ashlarMap.wrapS = THREE.RepeatWrapping;
  ashlarMap.wrapT = THREE.RepeatWrapping;
  ashlarMap.repeat.set(3, 1);
  ashlarMap.anisotropy = maxAnisotropy;

  const ashlarBump = new THREE.CanvasTexture(wallBumpCanvas);
  ashlarBump.colorSpace = THREE.NoColorSpace;
  ashlarBump.wrapS = THREE.RepeatWrapping;
  ashlarBump.wrapT = THREE.RepeatWrapping;
  ashlarBump.repeat.set(3, 1);
  ashlarBump.anisotropy = maxAnisotropy;

  // 3. Cedar Timber Wood Grain
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wdCtx = woodCanvas.getContext('2d')!;
  wdCtx.fillStyle = '#7c5333';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    wdCtx.fillStyle = rand() > 0.5 ? 'rgba(58, 34, 18, 0.32)' : 'rgba(155, 108, 66, 0.25)';
    wdCtx.fillRect(0, rand() * 256, 256, 2 + rand() * 5);
  }
  const woodMap = new THREE.CanvasTexture(woodCanvas);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.wrapS = THREE.RepeatWrapping;
  woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.anisotropy = maxAnisotropy;

  // 4. Warm Judean Desert Sand
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 256;
  sandCanvas.height = 256;
  const sCtx = sandCanvas.getContext('2d')!;
  sCtx.fillStyle = '#d7b47e';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    sCtx.fillStyle = rand() > 0.5 ? 'rgba(245, 224, 182, 0.25)' : 'rgba(166, 128, 78, 0.22)';
    sCtx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }
  const sandMap = new THREE.CanvasTexture(sandCanvas);
  sandMap.colorSpace = THREE.SRGBColorSpace;
  sandMap.wrapS = THREE.RepeatWrapping;
  sandMap.wrapT = THREE.RepeatWrapping;
  sandMap.repeat.set(8, 8);
  sandMap.anisotropy = maxAnisotropy;

  // 5. Soft Radial Contact Shadow Disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(32, 20, 10, 0.65)');
  grad.addColorStop(0.55, 'rgba(32, 20, 10, 0.28)');
  grad.addColorStop(1, 'rgba(32, 20, 10, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  cachedTextures = {
    cobbleMap,
    cobbleBump,
    ashlarMap,
    ashlarBump,
    woodMap,
    sandMap,
    contactShadowMap,
  };

  return cachedTextures;
}
