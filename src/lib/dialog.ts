/**
 * Native <dialog closedby="any"> helpers following Modern Web Guidance:
 * - Discrete display & overlay transition detection (handles Firefox bug 1882408).
 * - Smooth top-layer exit animation fallback using [data-closing].
 * - Safari light-dismiss fallback guarded by pointerdown target check.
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

function isOutsideDialog(dialog: HTMLDialogElement, clientX: number, clientY: number): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    clientY < rect.top ||
    clientY > rect.top + rect.height ||
    clientX < rect.left ||
    clientX > rect.left + rect.width
  );
}

export function attachDialogLightDismiss(dialog: HTMLDialogElement): void {
  // Route Esc / native close requests through closeTopLayer so exit animates cleanly
  dialog.addEventListener("cancel", (event) => {
    if (event.cancelable) event.preventDefault();
    void closeTopLayer(dialog);
  });

  // Fallback for browsers without <dialog closedby="any"> (e.g., Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    let pointerDownOutside = false;
    dialog.addEventListener("pointerdown", (event) => {
      pointerDownOutside =
        event.target === dialog && isOutsideDialog(dialog, event.clientX, event.clientY);
    });
    dialog.addEventListener("click", (event) => {
      if (!pointerDownOutside || event.target !== dialog) return;
      pointerDownOutside = false;
      if (isOutsideDialog(dialog, event.clientX, event.clientY)) {
        void closeTopLayer(dialog);
      }
    });
  }
}
