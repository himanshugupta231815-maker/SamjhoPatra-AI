import * as THREE from 'three';

export type StickerIconName =
  | 'laptop'
  | 'trophy'
  | 'rocket'
  | 'lightbulb'
  | 'book'
  | 'chat'
  | 'sticky'
  | 'heart'
  | 'cursor'
  | 'gradcap'
  | 'medal'
  | 'star'
  | 'pencil'
  | 'clock'
  | 'headphones'
  | 'coffee'
  | 'checklist';

export const STICKER_ICON_NAMES: StickerIconName[] = [
  'laptop',
  'book',
  'lightbulb',
  'book',
  'chat',
  'sticky',
  'checklist',
  'gradcap',
  'clock',
  'pencil',
  'clock',
  'chat',
  'sticky',
  'checklist',
];

const INK = '#1B2420';
const MOSS = '#3F5A48';
const SAGE = '#A9C0A0';
const MIST = '#D6E0C8';
const SUN = '#EDD46A';
const BUTTER = '#F4E6A6';
const CLAY = '#F0D5C8';
const CARD = '#FBFAF6';

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawIconArt(ctx: CanvasRenderingContext2D, name: StickerIconName) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (name) {
    case 'laptop': {
      roundedRect(ctx, 64, 84, 192, 122, 16);
      ctx.fillStyle = INK;
      ctx.fill();
      roundedRect(ctx, 78, 98, 164, 94, 8);
      ctx.fillStyle = MIST;
      ctx.fill();
      // Code bars on screen
      ctx.fillStyle = MOSS;
      ctx.fillRect(94, 114, 72, 10);
      ctx.fillStyle = SUN;
      ctx.fillRect(94, 134, 114, 10);
      ctx.fillStyle = INK;
      ctx.fillRect(94, 154, 86, 10);
      // Base
      roundedRect(ctx, 44, 210, 232, 24, 12);
      ctx.fillStyle = SAGE;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.stroke();
      break;
    }
    case 'trophy': {
      // Cup
      ctx.fillStyle = SUN;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(96, 76);
      ctx.lineTo(224, 76);
      ctx.quadraticCurveTo(220, 178, 160, 182);
      ctx.quadraticCurveTo(100, 178, 96, 76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Handles
      ctx.beginPath();
      ctx.arc(90, 116, 26, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(230, 116, 26, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      // Stem & base
      ctx.fillStyle = MOSS;
      roundedRect(ctx, 145, 182, 30, 34, 4);
      ctx.fill();
      ctx.stroke();
      roundedRect(ctx, 104, 214, 112, 26, 10);
      ctx.fillStyle = INK;
      ctx.fill();
      break;
    }
    case 'rocket': {
      ctx.save();
      ctx.translate(160, 160);
      ctx.rotate(-0.42);
      // Flame
      ctx.fillStyle = SUN;
      ctx.beginPath();
      ctx.moveTo(-22, 66);
      ctx.lineTo(0, 110);
      ctx.lineTo(22, 66);
      ctx.closePath();
      ctx.fill();
      // Fins
      ctx.fillStyle = CLAY;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-36, 18);
      ctx.lineTo(-68, 66);
      ctx.lineTo(-26, 56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(36, 18);
      ctx.lineTo(68, 66);
      ctx.lineTo(26, 56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      ctx.fillStyle = MIST;
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.quadraticCurveTo(48, -32, 38, 64);
      ctx.lineTo(-38, 64);
      ctx.quadraticCurveTo(-48, -32, 0, -96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Window
      ctx.beginPath();
      ctx.arc(0, -14, 20, 0, Math.PI * 2);
      ctx.fillStyle = MOSS;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'lightbulb': {
      ctx.fillStyle = SUN;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(160, 134, 62, Math.PI * 0.78, Math.PI * 0.22, false);
      ctx.lineTo(192, 206);
      ctx.lineTo(128, 206);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Base
      roundedRect(ctx, 130, 206, 60, 32, 10);
      ctx.fillStyle = MOSS;
      ctx.fill();
      ctx.stroke();
      // Filament
      ctx.beginPath();
      ctx.moveTo(142, 152);
      ctx.lineTo(160, 126);
      ctx.lineTo(178, 152);
      ctx.stroke();
      break;
    }
    case 'book': {
      roundedRect(ctx, 74, 72, 172, 176, 18);
      ctx.fillStyle = MOSS;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.stroke();
      // Spine
      roundedRect(ctx, 74, 72, 36, 176, 12);
      ctx.fillStyle = INK;
      ctx.fill();
      // Label plate
      roundedRect(ctx, 128, 108, 94, 52, 10);
      ctx.fillStyle = BUTTER;
      ctx.fill();
      ctx.stroke();
      // Bookmark ribbon
      ctx.fillStyle = CLAY;
      ctx.beginPath();
      ctx.moveTo(190, 248);
      ctx.lineTo(190, 212);
      ctx.lineTo(214, 212);
      ctx.lineTo(214, 248);
      ctx.lineTo(202, 236);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'chat': {
      ctx.fillStyle = MIST;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      roundedRect(ctx, 64, 80, 192, 134, 34);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(106, 212);
      ctx.lineTo(84, 248);
      ctx.lineTo(142, 212);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 3 dots
      [120, 160, 200].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(cx, 148, 11, 0, Math.PI * 2);
        ctx.fillStyle = INK;
        ctx.fill();
      });
      break;
    }
    case 'sticky': {
      ctx.save();
      ctx.translate(160, 160);
      ctx.rotate(-0.08);
      ctx.fillStyle = SUN;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-84, -84);
      ctx.lineTo(84, -84);
      ctx.lineTo(84, 42);
      ctx.lineTo(42, 84);
      ctx.lineTo(-84, 84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Folded corner
      ctx.fillStyle = BUTTER;
      ctx.beginPath();
      ctx.moveTo(42, 84);
      ctx.lineTo(42, 42);
      ctx.lineTo(84, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lines
      ctx.strokeStyle = MOSS;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-54, -34);
      ctx.lineTo(48, -34);
      ctx.moveTo(-54, 0);
      ctx.lineTo(36, 0);
      ctx.moveTo(-54, 34);
      ctx.lineTo(12, 34);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'heart': {
      ctx.fillStyle = CLAY;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(160, 240);
      ctx.bezierCurveTo(60, 180, 56, 94, 112, 82);
      ctx.bezierCurveTo(140, 76, 160, 102, 160, 114);
      ctx.bezierCurveTo(160, 102, 180, 76, 208, 82);
      ctx.bezierCurveTo(264, 94, 260, 180, 160, 240);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cursor': {
      ctx.fillStyle = SUN;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(92, 66);
      ctx.lineTo(234, 152);
      ctx.lineTo(168, 174);
      ctx.lineTo(198, 238);
      ctx.lineTo(166, 252);
      ctx.lineTo(136, 188);
      ctx.lineTo(92, 226);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'gradcap': {
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      // Top diamond
      ctx.beginPath();
      ctx.moveTo(160, 78);
      ctx.lineTo(256, 130);
      ctx.lineTo(160, 182);
      ctx.lineTo(64, 130);
      ctx.closePath();
      ctx.fill();
      // Cap base
      ctx.fillStyle = MOSS;
      ctx.beginPath();
      ctx.moveTo(106, 154);
      ctx.lineTo(106, 206);
      ctx.quadraticCurveTo(160, 236, 214, 206);
      ctx.lineTo(214, 154);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tassel
      ctx.strokeStyle = SUN;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(236, 140);
      ctx.lineTo(236, 214);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(236, 220, 11, 0, Math.PI * 2);
      ctx.fillStyle = SUN;
      ctx.fill();
      break;
    }
    case 'medal': {
      // Ribbons
      ctx.fillStyle = MOSS;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(116, 66);
      ctx.lineTo(160, 146);
      ctx.lineTo(126, 156);
      ctx.lineTo(86, 78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = CLAY;
      ctx.beginPath();
      ctx.moveTo(204, 66);
      ctx.lineTo(160, 146);
      ctx.lineTo(194, 156);
      ctx.lineTo(234, 78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Disc
      ctx.beginPath();
      ctx.arc(160, 186, 56, 0, Math.PI * 2);
      ctx.fillStyle = SUN;
      ctx.fill();
      ctx.stroke();
      // Inner star
      ctx.beginPath();
      ctx.arc(160, 186, 32, 0, Math.PI * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.stroke();
      break;
    }
    case 'star': {
      ctx.fillStyle = SUN;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const radius = i % 2 === 0 ? 94 : 42;
        const angle = (i * Math.PI) / spikes - Math.PI / 2;
        const px = 160 + Math.cos(angle) * radius;
        const py = 164 + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'pencil': {
      ctx.save();
      ctx.translate(160, 160);
      ctx.rotate(-0.72);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      // Shaft
      roundedRect(ctx, -26, -86, 52, 138, 6);
      ctx.fillStyle = SUN;
      ctx.fill();
      ctx.stroke();
      // Eraser
      roundedRect(ctx, -26, -108, 52, 28, 8);
      ctx.fillStyle = CLAY;
      ctx.fill();
      ctx.stroke();
      // Tip
      ctx.fillStyle = BUTTER;
      ctx.beginPath();
      ctx.moveTo(-26, 52);
      ctx.lineTo(26, 52);
      ctx.lineTo(0, 102);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(-10, 82);
      ctx.lineTo(10, 82);
      ctx.lineTo(0, 102);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'clock': {
      ctx.beginPath();
      ctx.arc(160, 160, 84, 0, Math.PI * 2);
      ctx.fillStyle = MIST;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(160, 160, 66, 0, Math.PI * 2);
      ctx.fillStyle = CARD;
      ctx.fill();
      ctx.strokeStyle = MOSS;
      ctx.lineWidth = 4;
      ctx.stroke();
      // Hands
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(160, 160);
      ctx.lineTo(160, 114);
      ctx.moveTo(160, 160);
      ctx.lineTo(198, 174);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(160, 160, 9, 0, Math.PI * 2);
      ctx.fillStyle = SUN;
      ctx.fill();
      break;
    }
    case 'headphones': {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(160, 158, 74, Math.PI, 0, false);
      ctx.stroke();
      ctx.fillStyle = SAGE;
      ctx.lineWidth = 7;
      roundedRect(ctx, 64, 152, 42, 76, 18);
      ctx.fill();
      ctx.stroke();
      roundedRect(ctx, 214, 152, 42, 76, 18);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'coffee': {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      // Handle
      ctx.beginPath();
      ctx.arc(224, 164, 28, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Cup
      roundedRect(ctx, 84, 116, 134, 114, 22);
      ctx.fillStyle = CLAY;
      ctx.fill();
      ctx.stroke();
      // Sleeve
      roundedRect(ctx, 84, 146, 134, 46, 4);
      ctx.fillStyle = MOSS;
      ctx.fill();
      ctx.stroke();
      // Steam
      ctx.strokeStyle = SUN;
      ctx.lineWidth = 7;
      [124, 152, 180].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x, 100);
        ctx.quadraticCurveTo(x - 10, 84, x, 70);
        ctx.stroke();
      });
      break;
    }
    case 'checklist': {
      roundedRect(ctx, 78, 66, 164, 188, 18);
      ctx.fillStyle = BUTTER;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.stroke();
      // Clip
      roundedRect(ctx, 124, 54, 72, 28, 10);
      ctx.fillStyle = MOSS;
      ctx.fill();
      ctx.stroke();
      // Check marks + lines
      [118, 162, 206].forEach((y) => {
        ctx.strokeStyle = MOSS;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(104, y);
        ctx.lineTo(114, y + 10);
        ctx.lineTo(132, y - 10);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(148, y);
        ctx.lineTo(214, y);
        ctx.stroke();
      });
      break;
    }
  }

  ctx.restore();
}

export interface StickerTexturePair {
  front: THREE.CanvasTexture;
  edge: THREE.CanvasTexture;
}

export function createStickerTexturePair(
  name: StickerIconName,
  maxAnisotropy: number,
): StickerTexturePair {
  const size = 320;

  // Step 1: Draw pure icon on a scratch canvas
  const artCanvas = document.createElement('canvas');
  artCanvas.width = size;
  artCanvas.height = size;
  const artCtx = artCanvas.getContext('2d')!;
  drawIconArt(artCtx, name);

  // Step 2: Create a white/cream silhouette for the thick die-cut sticker outline
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const maskCtx = maskCanvas.getContext('2d')!;
  maskCtx.drawImage(artCanvas, 0, 0);
  maskCtx.globalCompositeOperation = 'source-in';
  maskCtx.fillStyle = CARD;
  maskCtx.fillRect(0, 0, size, size);

  // Step 3: Compose front sticker with thick #FBFAF6 die-cut border
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = size;
  frontCanvas.height = size;
  const frontCtx = frontCanvas.getContext('2d')!;
  const borderRadius = 17;
  const samples = 24;
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    frontCtx.drawImage(
      maskCanvas,
      Math.cos(a) * borderRadius,
      Math.sin(a) * borderRadius,
    );
  }
  frontCtx.drawImage(maskCanvas, 0, 0);
  frontCtx.drawImage(artCanvas, 0, 0);

  // Step 4: Cardboard edge silhouette (warm sage-kraft cardboard backing)
  const edgeCanvas = document.createElement('canvas');
  edgeCanvas.width = size;
  edgeCanvas.height = size;
  const edgeCtx = edgeCanvas.getContext('2d')!;
  edgeCtx.drawImage(frontCanvas, 0, 0);
  edgeCtx.globalCompositeOperation = 'source-in';
  edgeCtx.fillStyle = '#9EB497';
  edgeCtx.fillRect(0, 0, size, size);

  const front = new THREE.CanvasTexture(frontCanvas);
  front.colorSpace = THREE.SRGBColorSpace;
  front.anisotropy = Math.min(maxAnisotropy, 4);

  const edge = new THREE.CanvasTexture(edgeCanvas);
  edge.colorSpace = THREE.SRGBColorSpace;
  edge.anisotropy = Math.min(maxAnisotropy, 4);

  return { front, edge };
}

function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  trackingPx: number,
): number {
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += ctx.measureText(text[i]).width;
    if (i < text.length - 1) w += trackingPx;
  }
  return w;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  startX: number,
  y: number,
  trackingPx: number,
): number {
  let x = startX;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + (i < text.length - 1 ? trackingPx : 0);
  }
  return x;
}

export function createHeadlineTextures(maxAnisotropy: number): {
  front: THREE.CanvasTexture;
  sage: THREE.CanvasTexture;
  moss: THREE.CanvasTexture;
  deep: THREE.CanvasTexture;
} {
  const width = 2048;
  const height = 820;

  const renderLayer = (textColor: string, dotColor: string, outlineColor?: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);

    const fontSpec = '800 280px "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
    ctx.font = fontSpec;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const tracking = -12;

    // Keep the original two-line dimensional treatment for the new product headline.
    const line1 = 'Read the';
    const line1W = measureTrackedWidth(ctx, line1, tracking);
    const line1X = (width - line1W) / 2;
    const line1Y = height * 0.305;

    ctx.fillStyle = textColor;
    if (outlineColor) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      let sx = line1X;
      for (let i = 0; i < line1.length; i++) {
        ctx.strokeText(line1[i], sx, line1Y);
        sx += ctx.measureText(line1[i]).width + (i < line1.length - 1 ? tracking : 0);
      }
    }
    drawTrackedText(ctx, line1, line1X, line1Y, tracking);

    // Line 2: the product promise, with its final dot in the accent color.
    const line2Main = 'fine print';
    const dot = '.';
    const mainW = measureTrackedWidth(ctx, line2Main, tracking);
    const dotW = ctx.measureText(dot).width;
    const totalW = mainW + dotW - 6;
    const startX = (width - totalW) / 2;
    const line2Y = height * 0.68;

    ctx.fillStyle = textColor;
    if (outlineColor) {
      let sx = startX;
      for (let i = 0; i < line2Main.length; i++) {
        ctx.strokeText(line2Main[i], sx, line2Y);
        sx += ctx.measureText(line2Main[i]).width + (i < line2Main.length - 1 ? tracking : 0);
      }
    }
    const endMainX = drawTrackedText(ctx, line2Main, startX, line2Y, tracking);

    ctx.fillStyle = dotColor;
    ctx.fillText(dot, endMainX - 6, line2Y);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(maxAnisotropy, 8);
    return tex;
  };

  return {
    front: renderLayer('#F3F0E8', '#EDD46A', 'rgba(27,36,32,0.16)'),
    sage: renderLayer('#86A382', '#D4BD5A'),
    moss: renderLayer('#56735C', '#AD9743'),
    deep: renderLayer('#384F40', '#847332'),
  };
}
