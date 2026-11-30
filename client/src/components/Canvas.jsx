import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 1.8;
const clamp = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +z.toFixed(2)));

// Scrollable, zoomable stage for the tree.
//  - drag empty space with the mouse to pan
//  - Ctrl/⌘ + wheel to zoom around the cursor
//  - two-finger pinch to zoom on touch screens
// Exposes fit() and scrollToNode(id) through its ref.
const Canvas = forwardRef(function Canvas({ zoom, setZoom, children }, ref) {
  const scroller = useRef(null);
  const inner = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const anchor = useRef(null); // keeps the point under the cursor fixed while zooming
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  // Track the tree's natural (unscaled) size
  useLayoutEffect(() => {
    const el = inner.current;
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // After a zoom, restore the anchor point so the view doesn't jump
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a) return;
    anchor.current = null;
    const s = scroller.current;
    const ratio = zoom / a.zoom;
    s.scrollLeft = (s.scrollLeft + a.x) * ratio - a.x;
    s.scrollTop = (s.scrollTop + a.y) * ratio - a.y;
  }, [zoom]);

  const zoomAt = (next, clientX, clientY) => {
    const s = scroller.current;
    const r = s.getBoundingClientRect();
    const z = clamp(next);
    if (z === zoomRef.current) return;
    anchor.current = { x: clientX - r.left, y: clientY - r.top, zoom: zoomRef.current };
    setZoom(z);
  };

  // Ctrl + wheel zoom, pinch zoom (need non-passive listeners)
  useEffect(() => {
    const s = scroller.current;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomAt(zoomRef.current * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX, e.clientY);
    };
    let pinch = null;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e) => {
      if (e.touches.length === 2) pinch = { d: dist(e.touches), z: zoomRef.current };
    };
    const onTouchMove = (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      zoomAt(pinch.z * (dist(e.touches) / pinch.d), cx, cy);
    };
    const onTouchEnd = (e) => e.touches.length < 2 && (pinch = null);
    s.addEventListener('wheel', onWheel, { passive: false });
    s.addEventListener('touchstart', onTouchStart, { passive: true });
    s.addEventListener('touchmove', onTouchMove, { passive: false });
    s.addEventListener('touchend', onTouchEnd);
    return () => {
      s.removeEventListener('wheel', onWheel);
      s.removeEventListener('touchstart', onTouchStart);
      s.removeEventListener('touchmove', onTouchMove);
      s.removeEventListener('touchend', onTouchEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drag-to-pan with the mouse
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.node, button')) return;
    const s = scroller.current;
    drag.current = { x: e.clientX, y: e.clientY, l: s.scrollLeft, t: s.scrollTop };
    s.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const s = scroller.current;
    s.scrollLeft = drag.current.l - (e.clientX - drag.current.x);
    s.scrollTop = drag.current.t - (e.clientY - drag.current.y);
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  useImperativeHandle(ref, () => ({
    fit() {
      const s = scroller.current;
      if (!size.w || !size.h) return;
      const pad = 48;
      const z = clamp(Math.min((s.clientWidth - pad) / size.w, (s.clientHeight - pad) / size.h, 1.2));
      setZoom(z);
      requestAnimationFrame(() => s.scrollTo({ left: 0, top: 0, behavior: 'smooth' }));
    },
    // Bring a person into view. top: true keeps the view at the top of the tree
    // (used to centre on the root after loading / expanding).
    scrollToNode(id, { smooth = true, top = false } = {}) {
      const s = scroller.current;
      const el = s?.querySelector(`[data-node-id="${id}"]`);
      if (!el) return;
      const sr = s.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      s.scrollTo({
        left: s.scrollLeft + r.left - sr.left - sr.width / 2 + r.width / 2,
        top: top ? 0 : s.scrollTop + r.top - sr.top - sr.height / 3,
        behavior: smooth ? 'smooth' : 'auto',
      });
    },
  }));

  return (
    <div
      ref={scroller}
      className={`canvas ${dragging ? 'dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="stage" style={{ width: size.w * zoom, height: size.h * zoom }}>
        <div ref={inner} className="org" style={{ transform: `scale(${zoom})` }}>
          {children}
        </div>
      </div>
    </div>
  );
});

export default Canvas;
