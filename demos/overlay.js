// Demo-only highlights, injected into the page by demos/lib.ts. Nothing here ships in the
// app. It draws above everything and never takes a tap, so the demo drives the real UI.
(() => {
  const ACCENT = "#f59e0b";
  const layer = () => {
    let root = document.getElementById("kf-demo");
    if (!root) {
      root = document.createElement("div");
      root.id = "kf-demo";
      root.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
      document.documentElement.appendChild(root);
    }
    return root;
  };
  const caption = (text, top) => {
    const box = document.createElement("div");
    box.textContent = text;
    box.style.cssText = [
      "position:fixed;left:12px;right:12px;padding:12px 14px;border-radius:12px",
      `background:#111827;color:#fff;border:2px solid ${ACCENT}`,
      "font:600 17px/1.35 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)",
      `top:${top}px`,
    ].join(";");
    return box;
  };
  // A Before or After label in the corner, apart from the layer that captions clear.
  const badge = () => {
    if (!window.__demoSide || document.getElementById("kf-demo-side")) return;
    const tag = document.createElement("div");
    tag.id = "kf-demo-side";
    tag.textContent = window.__demoSide === "before" ? "Before" : "After";
    tag.style.cssText = [
      "position:fixed;right:10px;bottom:10px;z-index:2147483647;pointer-events:none",
      "padding:6px 12px;border-radius:999px;font:700 15px/1 system-ui,sans-serif;color:#fff",
      `background:${window.__demoSide === "before" ? "#6b7280" : ACCENT}`,
    ].join(";");
    document.documentElement.appendChild(tag);
  };
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", badge);
  else badge();
  window.__demo = {
    clear() {
      layer().replaceChildren();
    },
    spot(box, text) {
      const root = layer();
      root.replaceChildren();
      const { x, y, width, height } = box;
      const pad = 6;
      const ring = document.createElement("div");
      ring.style.cssText = [
        `position:fixed;left:${x - pad}px;top:${y - pad}px`,
        `width:${width + pad * 2}px;height:${height + pad * 2}px`,
        `border:3px solid ${ACCENT};border-radius:12px`,
        "box-shadow:0 0 0 9999px rgba(0,0,0,.45)",
        "transition:all .25s ease",
      ].join(";");
      root.appendChild(ring);
      if (text) {
        const below = y + height + pad + 14;
        const fits = below + 110 < window.innerHeight;
        root.appendChild(
          // Below the ring if it fits, else above it, else inside its top edge.
          caption(text, fits ? below : y > 140 ? Math.max(12, y - 120) : y + 36),
        );
      }
    },
    card(heading, sub) {
      const root = layer();
      root.replaceChildren();
      const card = document.createElement("div");
      card.style.cssText = [
        "position:fixed;inset:0;display:flex;flex-direction:column;justify-content:center",
        "gap:12px;padding:32px;background:rgba(17,24,39,.94);color:#fff;text-align:center",
      ].join(";");
      const h = document.createElement("div");
      h.textContent = heading;
      h.style.cssText = `font:700 28px/1.2 system-ui,sans-serif;color:${ACCENT}`;
      const p = document.createElement("div");
      p.textContent = sub;
      p.style.cssText = "font:500 18px/1.4 system-ui,sans-serif";
      card.append(h, p);
      root.appendChild(card);
    },
    tap(x, y) {
      const dot = document.createElement("div");
      dot.style.cssText = [
        `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px`,
        `border-radius:50%;background:${ACCENT};opacity:.7;transform:scale(.4)`,
        "transition:transform .35s ease,opacity .5s ease",
      ].join(";");
      layer().appendChild(dot);
      requestAnimationFrame(() => {
        dot.style.transform = "scale(1.3)";
        dot.style.opacity = "0";
      });
      setTimeout(() => dot.remove(), 600);
    },
  };
})();
