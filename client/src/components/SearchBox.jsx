import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Avatar from './Avatar.jsx';

// Search people in the current tree. Ctrl/⌘+K or "/" focuses it.
export default function SearchBox({ people, byId, onPick }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef(null);
  const box = useRef(null);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return people
      .filter((p) => p.name.toLowerCase().includes(s) || p.spouse?.toLowerCase().includes(s))
      .slice(0, 8);
  }, [q, people]);

  useEffect(() => setActive(0), [q]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  const pick = (p) => {
    onPick(p);
    setQ('');
    setOpen(false);
    input.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      pick(results[active]);
    } else if (e.key === 'Escape') {
      setQ('');
      input.current?.blur();
    }
  };

  const parentName = (p) => (p.parentId && byId.get(p.parentId)?.name) || null;

  return (
    <div className="search" ref={box}>
      <Icon name="search" size={16} className="search-icon" />
      <input
        ref={input}
        value={q}
        placeholder="Search people…"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        aria-label="Search people"
      />
      <kbd className="search-kbd">Ctrl K</kbd>
      {open && q.trim() && (
        <div className="search-results">
          {results.length ? (
            results.map((p, i) => (
              <button
                key={p._id}
                className={`search-item ${i === active ? 'active' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
              >
                <Avatar name={p.name} gender={p.gender} size="sm" />
                <span className="search-text">
                  <b>
                    {p.name}
                    {p.spouse && <span className="muted"> & {p.spouse}</span>}
                  </b>
                  <small>
                    Gen {byId.get(p._id)?.gen}
                    {parentName(p) ? ` · child of ${parentName(p)}` : ' · eldest ancestor'}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <div className="search-empty">No one named “{q.trim()}”</div>
          )}
        </div>
      )}
    </div>
  );
}
