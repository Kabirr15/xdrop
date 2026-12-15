"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const motionQuery = "(prefers-reduced-motion: no-preference)";
function listen(callback) {
  const media = matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function useMotionAllowed() {
  return useSyncExternalStore(
    listen,
    () => matchMedia(motionQuery).matches,
    () => false,
  );
}
export function Snowfall() {
  const enabled = useMotionAllowed();
  const canvas = useRef(null);
  useEffect(() => {
    if (!enabled) return;
    const surface = canvas.current;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    const flakes = Array.from({ length: 112 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: Math.random() < 0.23 ? 4 : 2,
      speed: 10 + Math.random() * 29,
      shade: 0.18 + Math.random() * 0.3,
    }));
    let frame = 0;
    let last = 0;
    function resize() {
      surface.width = surface.clientWidth;
      surface.height = surface.clientHeight;
    }
    function draw(time) {
      const elapsed = last ? Math.min((time - last) / 1000, 0.05) : 0;
      last = time;
      const { width, height } = surface;
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.x = (flake.x + (elapsed * 4) / Math.max(1, width)) % 1;
        flake.y = (flake.y + (elapsed * flake.speed) / Math.max(1, height)) % 1;
        ctx.fillStyle = "rgba(255,255,255," + flake.shade + ")";
        ctx.fillRect(
          Math.floor(flake.x * width),
          Math.floor(flake.y * height),
          flake.size,
          flake.size,
        );
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    resize();
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [enabled]);
  return enabled ? (
    <canvas
      ref={canvas}
      className="snowfall pixel-snow-canvas"
      aria-hidden="true"
    />
  ) : null;
}

export function PublishTicket({ title, onDismiss }) {
  const dialog = useRef(null);
  const dragStart = useRef(null);
  const [torn, setTorn] = useState(false);
  const motion = useMotionAllowed();

  useEffect(() => {
    const receipt = dialog.current;
    receipt.showModal();
    return () => receipt.close();
  }, []);

  useEffect(() => {
    if (!torn) return;
    const timer = setTimeout(
      () => dialog.current?.close(),
      motion ? 1200 : 700,
    );
    return () => clearTimeout(timer);
  }, [torn, motion]);

  return (
    <dialog
      ref={dialog}
      onClose={(event) => {
        if (!event.currentTarget.open) onDismiss();
      }}
      className="receipt-dialog"
      aria-labelledby="receipt-heading"
    >
      <div className="receipt-content">
        <h2 id="receipt-heading">Publication receipt</h2>
        <div className="receipt-ticket" data-torn={torn}>
          <div className="receipt-paper">
            <div className="ticket-copy">
              <small>Published resource</small>
              <strong>{title}</strong>
            </div>
            <button
              type="button"
              className="ticket-stub"
              aria-label="Tear off publication receipt stub"
              aria-disabled={torn}
              autoFocus
              onClick={() => setTorn(true)}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0 || torn) return;
                dragStart.current = event.clientX;
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (dragStart.current === null || torn) return;
                const distance = Math.max(0, event.clientX - dragStart.current);
                if (motion)
                  event.currentTarget.style.setProperty(
                    "--pull",
                    Math.min(distance, 60) + "px",
                  );
                if (distance >= 48) setTorn(true);
              }}
              onLostPointerCapture={(event) => {
                dragStart.current = null;
                event.currentTarget.style.removeProperty("--pull");
              }}
            >
              Tear stub →
            </button>
          </div>
        </div>
        <p className="receipt-status" role="status">
          {torn
            ? "Your resource has been published."
            : "Drag the stub or press Enter to tear it."}
        </p>
        <button
          className="receipt-close"
          type="button"
          onClick={() => dialog.current?.close()}
        >
          Close receipt
        </button>
      </div>
    </dialog>
  );
}
