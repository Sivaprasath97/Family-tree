import { useEffect } from 'react';
import Icon from './Icon.jsx';

// Centered dialog on desktop, bottom sheet on phones (see CSS)
export default function Modal({ title, subtitle, icon, tone = 'brand', onClose, children, width = 460 }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ maxWidth: width }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <span className="sheet-grip" />
        <div className="modal-head">
          {icon && (
            <span className={`modal-icon ${tone}`}>
              <Icon name={icon} size={20} />
            </span>
          )}
          <div className="modal-titles">
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
