/**
 * Native <dialog closedby="any"> helpers following Modern Web Guidance:
 * - Discrete display & overlay transition detection (handles Firefox bug 1882408).
 * - Smooth top-layer exit animation fallback using [data-closing].
 * - Safari light-dismiss fallback when 'closedBy' is absent on HTMLDialogElement.prototype.
 */

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
}

export async function closeTopLayer(element: HTMLDialogElement): Promise<void> {
  if (!element.open) return;
  if (!supportsTopLayerExit()) {
    element.setAttribute("data-closing", "");
    const animations = element.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 320)),
      ]);
    }
    if (!element.hasAttribute("data-closing")) return;
    element.removeAttribute("data-closing");
  }
  element.close();
}

export function attachDialogLightDismiss(dialog: HTMLDialogElement): void {
  // Route Esc / native close requests through closeTopLayer so exit animates cleanly
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    void closeTopLayer(dialog);
  });

  // Fallback for browsers without <dialog closedby="any"> (e.g., Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (inside) return;
      void closeTopLayer(dialog);
    });
  }
}
