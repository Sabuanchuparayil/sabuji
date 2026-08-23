import type { DriveStep } from "driver.js";

/** Minimum painted size (display:none and collapsed nodes report 0×0). */
const MIN_BOX = 2;

export function isTourTargetBoxVisible(
  rect: { width: number; height: number; left: number; right: number },
  viewportWidth: number,
): boolean {
  if (rect.width < MIN_BOX || rect.height < MIN_BOX) return false;
  // Closed mobile drawer uses -translate-x-full (fully left of the viewport).
  // Vertical overflow inside the sidebar nav is OK — we scroll the item into view.
  if (rect.right < 1 || rect.left > viewportWidth - 1) return false;
  return true;
}

function hasHiddenAncestor(el: Element): boolean {
  let node: Element | null = el;
  while (node && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return true;
    node = node.parentElement;
  }
  return false;
}

/** True when the node is painted and not in a closed off-canvas drawer. */
export function isTourTargetVisible(el: Element): boolean {
  if (hasHiddenAncestor(el)) return false;
  const rect = el.getBoundingClientRect();
  return isTourTargetBoxVisible(rect, window.innerWidth);
}

/** First matching element that is actually on-screen (skips duplicate mobile clones). */
export function queryVisibleTourTarget(selector: string): HTMLElement | null {
  const nodes = document.querySelectorAll(selector);
  for (const node of nodes) {
    if (isTourTargetVisible(node)) return node as HTMLElement;
  }
  return null;
}

export function resolveVisibleTourSteps(steps: DriveStep[]): DriveStep[] {
  const resolved: DriveStep[] = [];
  for (const step of steps) {
    if (typeof step.element !== "string") {
      resolved.push(step);
      continue;
    }
    const selector = step.element;
    const el = queryVisibleTourTarget(selector);
    if (!el) continue;
    resolved.push({
      ...step,
      // Re-query on each highlight so we keep the visible clone if the DOM shifts.
      element: () => queryVisibleTourTarget(selector) ?? el,
    });
  }
  return resolved;
}
