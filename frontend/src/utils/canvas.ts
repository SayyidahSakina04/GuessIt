export function normalizeCoord(
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number } {
  return { x: x / width, y: y / height };
}

export function denormalizeCoord(
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number } {
  return { x: x * width, y: y * height };
}

export function hexToRgba(hex: string): [number, number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b, 255];
}

export function floodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillColor: string
) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const [fr, fg, fb, fa] = hexToRgba(fillColor);

  const sx = Math.round(startX);
  const sy = Math.round(startY);
  if (sx < 0 || sx >= width || sy < 0 || sy >= height) return;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  // Don't fill if same color
  if (sr === fr && sg === fg && sb === fb && sa === fa) return;

  const tolerance = 30;

  function matches(idx: number): boolean {
    return (
      Math.abs(data[idx] - sr) <= tolerance &&
      Math.abs(data[idx + 1] - sg) <= tolerance &&
      Math.abs(data[idx + 2] - sb) <= tolerance &&
      Math.abs(data[idx + 3] - sa) <= tolerance
    );
  }

  const queue: [number, number][] = [[sx, sy]];
  const visited = new Uint8Array(width * height);

  while (queue.length > 0) {
    const [cx, cy] = queue.pop()!;
    const pixelIdx = cy * width + cx;

    if (cx < 0 || cx >= width || cy < 0 || cy >= height) continue;
    if (visited[pixelIdx]) continue;

    const dataIdx = pixelIdx * 4;
    if (!matches(dataIdx)) continue;

    visited[pixelIdx] = 1;
    data[dataIdx] = fr;
    data[dataIdx + 1] = fg;
    data[dataIdx + 2] = fb;
    data[dataIdx + 3] = fa;

    queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }

  ctx.putImageData(imageData, 0, 0);
}
