import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const isMobile = () => window.matchMedia('(max-width: 640px)').matches;

// Desktop: floating menu at (x, y).  Mobile: bottom sheet with a dimmed backdrop.
// items: [{ icon, label, hint, onClick, danger, disabled } | { divider: true }]
export default function ContextMenu({ x, y, title, subtitle, header, items, onClose, align = 'left' }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y, opacity: 0 });
  const mobile = isMobile();
  // Lifting the finger after a long-press can produce a stray click on the
  // backdrop; ignore taps in the first moments after the sheet opens.
  const openedAt = useRef(Date.now());
  const closeIfSettled = () => Date.now() - openedAt.current > 400 && onClose();

  // Keep the floating menu inside the window
  useLayoutEffect(() => {
    if (mobile) return;
    const r = ref.current.getBoundingClientRect();
    const left = align === 'right' ? x - r.width : x;
    setPos({
      left: Math.max(8, Math.min(left, window.innerWidth - r.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)),
      opacity: 1,
    });
  }, [x, y, mobile, align]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    const onDown = (e) => !ref.current?.contains(e.target) && onClose();
    window.addEventListener('keydown', onKey);
    if (!mobile) {
      window.addEventListener('pointerdown', onDown);
      window.addEventListener('wheel', onClose, { passive: true });
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('wheel', onClose);
    };
  }, [onClose, mobile]);

  const menu = (
    <div
      ref={ref}
      className={`menu ${mobile ? 'sheet' : 'floating'}`}
      style={mobile ? undefined : pos}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      {mobile && <span className="sheet-grip" />}
      {(title || header) && (
        <div className="menu-head">
          {header}
          <div>
            <div className="menu-title">{title}</div>
            {subtitle && <div className="menu-subtitle">{subtitle}</div>}
          </div>
        </div>
      )}
      {items.map((item, i) =>
        item.divider ? (
          <div key={i} className="menu-divider" />
        ) : (
          <button
            key={i}
            role="menuitem"
            className={`menu-item ${item.danger ? 'danger' : ''}`}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onClick();
            }}
          >
            <span className="menu-icon"><Icon name={item.icon} size={17} /></span>
            <span className="menu-label">{item.label}</span>
            {item.hint && <span className="menu-hint">{item.hint}</span>}
          </button>
        )
      )}
      {mobile && (
        <button className="menu-cancel" onClick={onClose}>Cancel</button>
      )}
    </div>
  );

  if (!mobile) return menu;
  return (
    <div className="sheet-backdrop" onClick={closeIfSettled}>
      <div onClick={(e) => e.stopPropagation()}>{menu}</div>
    </div>
  );
}
