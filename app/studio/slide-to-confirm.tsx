"use client";

import { useRef, useState, type PointerEvent } from "react";

export function SlideToConfirm({ busy }: { busy: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: number; start: number } | null>(null);
  const [offset, setOffset] = useState(0);

  function position(event: PointerEvent<HTMLDivElement>) {
    const travel = Math.max(
      0,
      (track.current?.clientWidth ?? 0) - event.currentTarget.offsetWidth - 8,
    );
    const distance = event.clientX - (grab.current?.start ?? event.clientX);
    return { travel, moved: Math.min(Math.max(0, distance), travel) };
  }

  function reset(event: PointerEvent<HTMLDivElement>) {
    if (grab.current?.id !== event.pointerId) return;
    grab.current = null;
    setOffset(0);
  }

  return (
    <div className="delete-confirm">
      <div className="delete-slide" ref={track} aria-hidden="true">
        <span>{busy ? "Deleting…" : "Slide to delete"}</span>
        <div
          className="delete-slide-thumb"
          style={{ transform: `translateX(${offset}px)` }}
          onPointerDown={(event) => {
            if (busy || grab.current || !event.isPrimary || event.button !== 0)
              return;
            event.currentTarget.setPointerCapture(event.pointerId);
            grab.current = { id: event.pointerId, start: event.clientX };
          }}
          onPointerMove={(event) => {
            if (grab.current?.id === event.pointerId)
              setOffset(position(event).moved);
          }}
          onPointerUp={(event) => {
            if (grab.current?.id !== event.pointerId) return;
            const { travel, moved } = position(event);
            reset(event);
            // Only a release at the far end confirms the action.
            if (!busy && travel > 0 && moved === travel)
              event.currentTarget.closest("form")?.requestSubmit();
          }}
          onPointerCancel={reset}
          onLostPointerCapture={reset}
        >
          →
        </div>
      </div>
      <button className="delete-confirm-button" disabled={busy}>
        {busy ? "Deleting…" : "Confirm permanent deletion"}
      </button>
    </div>
  );
}
