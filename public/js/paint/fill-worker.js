import { floodFill } from './floodfill.js';

self.onmessage = ({ data: { id, buffer, width, height, x, y, color } }) => {
  const pixels = new Uint8ClampedArray(buffer);
  const rect = floodFill(pixels, width, height, x, y, color);
  self.postMessage({ id, buffer, rect }, [buffer]);
};
