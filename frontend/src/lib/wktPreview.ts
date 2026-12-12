export interface Point2D {
  x: number;
  y: number;
}

/**
 * Parses a WKT POLYGON or POINT into normalized SVG viewport coordinates (0..64).
 */
export function wktToSvgPoints(wkt: string, size = 64, padding = 8): string | null {
  const match = wkt.match(/\(([^()]+)\)/);
  if (!match) {
    return null;
  }

  const coords: Point2D[] = match[1]
    .split(",")
    .map((pair) => pair.trim().split(/\s+/).map(Number))
    .filter((nums) => nums.length >= 2 && !Number.isNaN(nums[0]) && !Number.isNaN(nums[1]))
    .map(([x, y]) => ({ x, y }));

  if (coords.length < 2) {
    return null;
  }

  const xs = coords.map((c) => c.x);
  const ys = coords.map((c) => c.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const usable = size - padding * 2;

  return coords
    .map((c) => {
      const nx = padding + ((c.x - minX) / spanX) * usable;
      const ny = padding + (1 - (c.y - minY) / spanY) * usable;
      return `${nx.toFixed(1)},${ny.toFixed(1)}`;
    })
    .join(" ");
}
