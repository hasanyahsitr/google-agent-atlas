/**
 * Safe DOM element creation helper (never parses untrusted strings as HTML).
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | boolean | number | undefined>,
  children?: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === false) continue;
      if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  if (children) {
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      node.append(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }
  return node;
}

/**
 * Create an inline SVG element cleanly without innerHTML.
 */
export function svgIcon(
  viewBox: string,
  paths: Array<{ d?: string; cx?: number; cy?: number; r?: number; fill?: string; stroke?: string; strokeWidth?: number; strokeLinecap?: string; strokeLinejoin?: string }>,
  className = "w-4 h-4 shrink-0"
): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  for (const p of paths) {
    if (p.d) {
      const pathEl = document.createElementNS(ns, "path");
      pathEl.setAttribute("d", p.d);
      if (p.fill) pathEl.setAttribute("fill", p.fill);
      if (p.stroke) pathEl.setAttribute("stroke", p.stroke);
      if (p.strokeWidth) pathEl.setAttribute("stroke-width", String(p.strokeWidth));
      if (p.strokeLinecap) pathEl.setAttribute("stroke-linecap", p.strokeLinecap);
      if (p.strokeLinejoin) pathEl.setAttribute("stroke-linejoin", p.strokeLinejoin);
      svg.appendChild(pathEl);
    } else if (p.cx !== undefined && p.cy !== undefined && p.r !== undefined) {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", String(p.cx));
      c.setAttribute("cy", String(p.cy));
      c.setAttribute("r", String(p.r));
      if (p.fill) c.setAttribute("fill", p.fill);
      if (p.stroke) c.setAttribute("stroke", p.stroke);
      if (p.strokeWidth) c.setAttribute("stroke-width", String(p.strokeWidth));
      svg.appendChild(c);
    }
  }
  return svg;
}

export function clearChildren(node: HTMLElement): void {
  node.replaceChildren();
}

export function initials(login: string): string {
  const clean = login.replace(/[^a-zA-Z0-9]/g, " ").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return login.slice(0, 2).toUpperCase();
}
