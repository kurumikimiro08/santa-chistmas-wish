/**
 * Scanline flood fill บนข้อมูลพิกเซล RGBA (แก้ไข data โดยตรง)
 * คืนกรอบบริเวณที่เปลี่ยน { x, y, w, h } หรือ null ถ้าไม่มีอะไรเปลี่ยน
 */
export function floodFill(data, width, height, x, y, color, { tolerance = 40, edge = 190 } = {}) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= width || y >= height) return null;
  const [fr, fg, fb] = color;
  const start = (y * width + x) * 4;
  const sr = data[start], sg = data[start + 1], sb = data[start + 2], sa = data[start + 3];
  if (sa === 255 && Math.max(Math.abs(sr - fr), Math.abs(sg - fg), Math.abs(sb - fb)) <= 1) return null;

  const distance = (i) => Math.max(Math.abs(data[i] - sr), Math.abs(data[i + 1] - sg), Math.abs(data[i + 2] - sb), Math.abs(data[i + 3] - sa));
  const filled = new Uint8Array(width * height);
  const open = (p) => !filled[p] && distance(p * 4) <= tolerance;
  const stack = [y * width + x];
  let minX = x, maxX = x, minY = y, maxY = y;

  while (stack.length) {
    const p = stack.pop();
    if (!open(p)) continue;
    const row = (p / width) | 0;
    const rowStart = row * width, rowEnd = rowStart + width - 1;
    let left = p, right = p;
    while (left > rowStart && open(left - 1)) left--;
    while (right < rowEnd && open(right + 1)) right++;
    let above = false, below = false;
    for (let q = left; q <= right; q++) {
      filled[q] = 1;
      if (row > 0) {
        const can = open(q - width);
        if (can && !above) stack.push(q - width);
        above = can;
      }
      if (row < height - 1) {
        const can = open(q + width);
        if (can && !below) stack.push(q + width);
        below = can;
      }
    }
    minX = Math.min(minX, left - rowStart); maxX = Math.max(maxX, right - rowStart);
    minY = Math.min(minY, row); maxY = Math.max(maxY, row);
  }

  // ขอบเรียบ (anti-alias): หาพิกเซลติดกับพื้นที่ที่เติม ก่อนเขียนสีใด ๆ
  const x0 = Math.max(0, minX - 1), x1 = Math.min(width - 1, maxX + 1);
  const y0 = Math.max(0, minY - 1), y1 = Math.min(height - 1, maxY + 1);
  const fringe = [];
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const p = py * width + px;
      if (filled[p]) continue;
      if (((px > 0 && filled[p - 1]) || (px < width - 1 && filled[p + 1]) || (py > 0 && filled[p - width]) || (py < height - 1 && filled[p + width])) && distance(p * 4) < edge) fringe.push(p);
    }
  }
  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const p = py * width + px;
      if (!filled[p]) continue;
      const i = p * 4;
      data[i] = fr; data[i + 1] = fg; data[i + 2] = fb; data[i + 3] = 255;
    }
  }
  for (const p of fringe) {
    const i = p * 4;
    data[i] = (data[i] + fr) >> 1; data[i + 1] = (data[i + 1] + fg) >> 1; data[i + 2] = (data[i + 2] + fb) >> 1; data[i + 3] = 255;
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
