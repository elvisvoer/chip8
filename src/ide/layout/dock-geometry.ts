export type DockEdge = "top" | "bottom" | "left" | "right";
export type FloatingRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function clampRect(rect: FloatingRect, bounds: DOMRect): FloatingRect {
  const width = Math.min(rect.width, bounds.width);
  const height = Math.min(rect.height, bounds.height);
  return {
    width,
    height,
    x: Math.max(0, Math.min(rect.x, bounds.width - width)),
    y: Math.max(0, Math.min(rect.y, bounds.height - height)),
  };
}

export function edgeAt(rect: FloatingRect, bounds: DOMRect): DockEdge | null {
  const edgeDistances: [DockEdge, number][] = [
    ["left", -rect.x],
    ["right", rect.x + rect.width - bounds.width],
    ["top", -rect.y],
    ["bottom", rect.y + rect.height - bounds.height],
  ];
  const reachedEdges = edgeDistances.filter(
    ([edge, distance]) =>
      distance >= 0 &&
      !(
        distance === 0 &&
        (edge === "left" || edge === "right"
          ? rect.width === bounds.width
          : rect.height === bounds.height)
      ),
  );
  reachedEdges.sort((a, b) => b[1] - a[1]);
  return reachedEdges[0]?.[0] ?? null;
}
