import React, { useEffect, useRef } from 'react';

const EDGES = [
  'top', 'bottom', 'left', 'right',
  'top-left', 'top-right', 'bottom-left', 'bottom-right',
];

// Thin, keyboard-safe drag zones along the window edges. All geometry is
// validated again in the main process, so these values are only a request.
export default function WindowHandles({ api, enabled }) {
  const drag = useRef(null);
  const lastSent = useRef(0);

  useEffect(() => () => {
    drag.current = null;
    document.body.classList.remove('window-resizing');
  }, []);

  if (!enabled || !api || typeof api.windowResize !== 'function' || typeof api.windowBounds !== 'function') return null;

  async function start(event) {
    const edge = event.currentTarget && event.currentTarget.dataset.edge;
    if (!EDGES.includes(edge)) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (_) { /* pointer capture is optional */ }
    let origin = null;
    try { origin = await api.windowBounds(); } catch (_) { return; }
    if (!origin) return;
    drag.current = {
      edge,
      x: event.clientX,
      y: event.clientY,
      origin: {
        x: origin.x, y: origin.y, width: origin.width, height: origin.height,
      },
    };
    lastSent.current = 0;
    document.body.classList.add('window-resizing');
  }

  async function move(event) {
    const current = drag.current;
    if (!current) return;
    event.preventDefault();
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - lastSent.current < 16) return;
    lastSent.current = now;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    const { width, height } = current.origin;
    let nextWidth = width;
    let nextHeight = height;
    if (current.edge.includes('right')) nextWidth = width + dx;
    if (current.edge.includes('left')) nextWidth = width - dx;
    if (current.edge.includes('bottom')) nextHeight = height + dy;
    if (current.edge.includes('top')) nextHeight = height - dy;
    try {
      await api.windowResize({ width: nextWidth, height: nextHeight, origin: current.origin, anchor: current.edge });
    } catch (_) { /* keep dragging; main process may be busy */ }
  }

  function end(event) {
    if (!drag.current) return;
    drag.current = null;
    document.body.classList.remove('window-resizing');
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch (_) { /* ignore */ }
  }

  return (
    <div className="window-handles" aria-hidden="true">
      {EDGES.map((edge) => (
        <div
          key={edge}
          data-edge={edge}
          className={`win-handle win-${edge}`}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        />
      ))}
    </div>
  );
}
