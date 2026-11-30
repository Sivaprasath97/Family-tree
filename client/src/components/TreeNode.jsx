import { memo, useRef } from 'react';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';

const LONG_PRESS_MS = 500;
const spouseGenderOf = (g) => (g === 'male' ? 'female' : g === 'female' ? 'male' : '');

// Recursive org-chart node.
// Click / tap              -> show / hide the children under this node
// Right-click / long-press -> open the menu (add child, edit, delete ...)
function TreeNode({ node, expanded, onToggle, onContextMenu, selectedId, highlightId }) {
  const hasChildren = node.children.length > 0;
  const isOpen = expanded.has(node._id);

  // Long-press support for touch screens (phones have no right-click)
  const press = useRef({ timer: null, fired: false, x: 0, y: 0 });

  const onTouchStart = (e) => {
    const t = e.touches[0];
    press.current = { timer: null, fired: false, x: t.clientX, y: t.clientY };
    press.current.timer = setTimeout(() => {
      press.current.fired = true;
      navigator.vibrate?.(15);
      onContextMenu({ clientX: press.current.x, clientY: press.current.y }, node);
    }, LONG_PRESS_MS);
  };
  const cancelPress = () => clearTimeout(press.current.timer);
  const onTouchMove = (e) => {
    const t = e.touches[0];
    // Moving the finger more than a few px means the user is scrolling
    if (Math.abs(t.clientX - press.current.x) > 10 || Math.abs(t.clientY - press.current.y) > 10) {
      cancelPress();
    }
  };

  const classes = [
    'node',
    node.gender || 'neutral',
    selectedId === node._id && 'selected',
    highlightId === node._id && 'highlight',
    !node.parentId && 'root',
    node.spouse && 'couple',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li>
      <div
        className={classes}
        data-node-id={node._id}
        role="button"
        tabIndex={0}
        aria-expanded={hasChildren ? isOpen : undefined}
        onClick={() => {
          if (press.current.fired) {
            press.current.fired = false; // a long-press already opened the menu
            return;
          }
          onToggle(node._id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle(node._id);
          } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            onContextMenu({ clientX: r.left + r.width / 2, clientY: r.bottom }, node);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (press.current.fired) return; // Android fires this after our long-press too
          onContextMenu(e, node);
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={cancelPress}
        onTouchCancel={cancelPress}
      >
        <span className="gen-tag">Gen {node.gen}</span>
        <div className="avatars">
          <Avatar name={node.name} gender={node.gender} />
          {node.spouse && <Avatar name={node.spouse} gender={spouseGenderOf(node.gender)} />}
        </div>
        <div className="node-text">
          <div className="node-name">{node.name}</div>
          {node.spouse && (
            <div className="node-spouse">
              <Icon name="heart" size={11} strokeWidth={2.2} />
              {node.spouse}
            </div>
          )}
          {node.note && <div className="node-note">{node.note}</div>}
        </div>

        {hasChildren && (
          <span className={`kids ${isOpen ? 'open' : ''}`} aria-hidden="true">
            <Icon name="chevronDown" size={12} strokeWidth={2.6} />
            {node.children.length}
          </span>
        )}
      </div>

      {hasChildren && isOpen && (
        <ul className="children">
          {node.children.map((child) => (
            <TreeNode
              key={child._id}
              node={child}
              expanded={expanded}
              onToggle={onToggle}
              onContextMenu={onContextMenu}
              selectedId={selectedId}
              highlightId={highlightId}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default memo(TreeNode);
