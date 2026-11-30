import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import TreeNode from './components/TreeNode.jsx';
import ContextMenu from './components/ContextMenu.jsx';
import PersonForm from './components/PersonForm.jsx';
import TreeForm from './components/TreeForm.jsx';
import { ConfirmDialog, PromptDialog } from './components/Dialogs.jsx';
import Canvas, { MAX_ZOOM, MIN_ZOOM } from './components/Canvas.jsx';
import SearchBox from './components/SearchBox.jsx';
import Icon from './components/Icon.jsx';
import Avatar, { initials } from './components/Avatar.jsx';

// ---------- helpers ----------
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode etc. */
    }
  },
};

const isPhone = () => window.innerWidth <= 640;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Turn the flat list from MongoDB into a nested tree (+ generation numbers & stats)
function buildTree(people) {
  const byId = new Map(people.map((p) => [p._id, { ...p, children: [] }]));
  let root = null;
  for (const p of byId.values()) {
    if (p.parentId && byId.has(p.parentId)) byId.get(p.parentId).children.push(p);
    else if (!p.parentId) root = p;
  }
  for (const p of byId.values()) p.children.sort((a, b) => a.order - b.order);

  let generations = 0;
  const walk = (n, g) => {
    n.gen = g;
    generations = Math.max(generations, g);
    n.children.forEach((c) => walk(c, g + 1));
  };
  if (root) walk(root, 1);

  const members = people.length + people.filter((p) => p.spouse).length;
  return { root, byId, stats: { members, generations } };
}

const descendantIds = (node, acc = []) => {
  acc.push(node._id);
  node.children.forEach((c) => descendantIds(c, acc));
  return acc;
};

export default function App() {
  const [trees, setTrees] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(new Set());
  const [focusId, setFocusId] = useState(null); // "show only this branch"
  const [selectedId, setSelectedId] = useState(null);
  const [highlightId, setHighlightId] = useState(null); // flash after search
  const [menu, setMenu] = useState(null); // { x, y, node } | { x, y, kind: 'tree' }
  const [modal, setModal] = useState(null);
  const [zoom, setZoom] = useState(() => (isPhone() ? 0.8 : 1));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0); // bump to re-fetch the open tree
  const [toasts, setToasts] = useState([]);
  const [showHint, setShowHint] = useState(() => store.get('ft-hint') !== 'off');
  const [theme, setTheme] = useState(
    () => store.get('ft-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  );
  const canvas = useRef(null);

  const { root, byId, stats } = useMemo(() => buildTree(people), [people]);
  const shownRoot = (focusId && byId.get(focusId)) || root;
  const activeTree = trees.find((t) => t._id === activeId);
  const selected = selectedId && byId.get(selectedId);

  // ---------- theme ----------
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1613' : '#163a2d');
    store.set('ft-theme', theme);
  }, [theme]);

  // ---------- toasts ----------
  const toast = useCallback((text, type = 'success') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // ---------- data ----------
  const loadTrees = useCallback(async () => {
    const list = await api.listTrees();
    setTrees(list);
    return list;
  }, []);

  const loadPeople = useCallback(async (treeId) => {
    const { people } = await api.getTree(treeId);
    setPeople(people);
    return people;
  }, []);

  const init = useCallback(() => {
    setError('');
    setLoading(true);
    loadTrees()
      .then((list) => {
        const last = store.get('ft-active');
        setActiveId(list.find((t) => t._id === last)?._id || list[0]?._id || null);
        if (!list.length) setLoading(false);
      })
      .catch((e) => {
        setError(`Can't reach the server. Is it running? (${e.message})`);
        setLoading(false);
      });
  }, [loadTrees]);

  useEffect(init, [init]);

  // When the selected tree changes: load it and show the root's children
  // Old people are cleared at once so one tree's people never show (or get
  // edited) under another tree's name, and late responses are ignored.
  useEffect(() => {
    setPeople([]);
    setFocusId(null);
    setSelectedId(null);
    if (!activeId) return;
    store.set('ft-active', activeId);
    setError('');
    setLoading(true);
    let cancelled = false;
    api
      .getTree(activeId)
      .then(({ people: list }) => {
        if (cancelled) return;
        setPeople(list);
        const r = list.find((p) => !p.parentId);
        setExpanded(new Set(r ? [r._id] : []));
        if (r) setTimeout(() => canvas.current?.scrollToNode(r._id, { smooth: false, top: true }), 60);
      })
      .catch((e) => !cancelled && setError(`Couldn't load this tree: ${e.message}`))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [activeId, reloadKey]);

  // ---------- tree interactions ----------
  const toggle = useCallback((id) => {
    setSelectedId(id);
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const openMenu = useCallback((e, node) => {
    setSelectedId(node._id);
    setMenu({ x: e.clientX, y: e.clientY, node });
  }, []);
  const closeMenu = useCallback(() => setMenu(null), []);

  // Centre the view on the top person after the layout changes
  const centerOn = (id, smooth = true) =>
    setTimeout(() => canvas.current?.scrollToNode(id, { smooth, top: true }), 60);

  const expandAll = () => {
    if (!shownRoot) return;
    setExpanded(new Set(descendantIds(shownRoot)));
    centerOn(shownRoot._id);
  };
  const collapseAll = () => {
    if (!shownRoot) return;
    setExpanded(new Set([shownRoot._id]));
    centerOn(shownRoot._id);
  };
  const showBranch = (id) => {
    setFocusId(id);
    centerOn(id || root?._id);
  };
  const stepZoom = (dir) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(z + dir * 0.1).toFixed(2))));

  // Jump to a person found by search: open their ancestors, select and scroll to them
  const goToPerson = (p) => {
    const ancestors = [];
    let inFocus = !focusId;
    for (let n = byId.get(p._id); n; n = n.parentId ? byId.get(n.parentId) : null) {
      if (n._id === focusId) inFocus = true;
      if (n._id !== p._id) ancestors.push(n._id);
    }
    if (!inFocus) setFocusId(null);
    setExpanded((prev) => new Set([...prev, ...ancestors]));
    setSelectedId(p._id);
    setHighlightId(p._id);
    setTimeout(() => canvas.current?.scrollToNode(p._id), 80);
    setTimeout(() => setHighlightId((h) => (h === p._id ? null : h)), 2400);
  };

  // Path from root to the focused node, for the breadcrumb
  const breadcrumb = [];
  for (let n = focusId && shownRoot; n; n = n.parentId ? byId.get(n.parentId) : null) breadcrumb.unshift(n);

  // ---------- actions ----------
  const addChild = async (parent, form) => {
    if (parent.treeId !== activeId) throw new Error('This person is not in the open tree. Please reload and try again.');
    await api.addPerson({ ...form, parentId: parent._id });
    await loadPeople(activeId);
    setExpanded((prev) => new Set(prev).add(parent._id));
    toast(`${form.name} added under ${parent.name}`);
  };

  const editPerson = async (node, form) => {
    await api.updatePerson(node._id, form);
    await loadPeople(activeId);
    toast('Changes saved');
  };

  const askDeletePerson = (node) => {
    const extra = descendantIds(node).length - 1;
    setModal({
      type: 'confirm',
      danger: true,
      title: `Delete ${node.name}?`,
      message: extra
        ? `This also removes ${plural(extra, 'person')} in ${node.name}'s branch. This can't be undone.`
        : "This can't be undone.",
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await api.deletePerson(node._id);
        } catch (e) {
          toast(e.message, 'error');
          throw e;
        }
        if (focusId && descendantIds(node).includes(focusId)) setFocusId(null);
        if (selectedId === node._id) setSelectedId(null);
        await loadPeople(activeId);
        toast(`${node.name} deleted`);
      },
    });
  };

  const createTree = async (form) => {
    const tree = await api.createTree(form);
    await loadTrees();
    setActiveId(tree._id);
    toast(`“${tree.name}” created`);
  };

  const askRenameTree = () =>
    setModal({
      type: 'prompt',
      title: 'Rename family tree',
      label: 'Tree name',
      initial: activeTree.name,
      onSubmit: async (name) => {
        await api.updateTree(activeId, { name });
        await loadTrees();
        toast('Tree renamed');
      },
    });

  const askDeleteTree = () =>
    setModal({
      type: 'confirm',
      danger: true,
      title: `Delete “${activeTree.name}”?`,
      message: `All ${plural(people.length, 'person')} in this tree will be permanently removed.`,
      confirmLabel: 'Delete tree',
      onConfirm: async () => {
        try {
          await api.deleteTree(activeId);
        } catch (e) {
          toast(e.message, 'error');
          throw e;
        }
        const list = await loadTrees();
        setActiveId(list[0]?._id || null);
        toast('Tree deleted');
      },
    });

  const addMember = () => {
    const parent = selected || shownRoot;
    if (parent) setModal({ type: 'add', node: parent });
  };

  // ---------- menus ----------
  const nodeMenu = (node) => {
    const open = expanded.has(node._id);
    const kids = node.children.length;
    return [
      { icon: 'plus', label: 'Add child', hint: 'under ' + node.name, onClick: () => setModal({ type: 'add', node }) },
      { icon: 'edit', label: 'Edit details', onClick: () => setModal({ type: 'edit', node }) },
      { divider: true },
      {
        icon: open ? 'chevronDown' : 'chevronRight',
        label: open ? 'Hide children' : 'Show children',
        disabled: !kids,
        onClick: () => toggle(node._id),
      },
      {
        icon: 'expand',
        label: 'Expand whole branch',
        disabled: !kids,
        onClick: () => setExpanded((prev) => new Set([...prev, ...descendantIds(node)])),
      },
      {
        icon: 'focus',
        label: 'Show only this branch',
        disabled: node._id === shownRoot?._id,
        onClick: () => {
          showBranch(node._id);
          setExpanded((prev) => new Set(prev).add(node._id));
        },
      },
      { divider: true },
      {
        icon: 'trash',
        label: node.parentId ? 'Delete' : 'Root can’t be deleted',
        hint: kids ? 'with branch' : '',
        danger: true,
        disabled: !node.parentId,
        onClick: () => askDeletePerson(node),
      },
    ];
  };

  const treeMenu = [
    { icon: 'expand', label: 'Expand all', onClick: expandAll },
    { icon: 'collapse', label: 'Collapse all', onClick: collapseAll },
    { divider: true },
    { icon: 'edit', label: 'Rename tree', onClick: askRenameTree },
    { icon: 'trash', label: 'Delete tree', danger: true, onClick: askDeleteTree },
  ];

  const openTreeMenu = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ x: r.right, y: r.bottom + 6, kind: 'tree' });
  };

  const hideHint = () => {
    setShowHint(false);
    store.set('ft-hint', 'off');
  };

  // ---------- render ----------
  return (
    <div className={`app ${drawerOpen ? 'drawer-open' : ''}`}>
      <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />

      {/* ================= Sidebar ================= */}
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="tree" size={22} />
          </span>
          <div>
            <div className="brand-name">Vamsam</div>
            <div className="brand-tag">Family Tree</div>
          </div>
          <button className="icon-btn drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <button
          className="btn gold block"
          onClick={() => {
            setDrawerOpen(false);
            setModal({ type: 'tree' });
          }}
        >
          <Icon name="plus" size={17} strokeWidth={2.2} /> New family tree
        </button>

        <div className="side-label">
          Your trees <span>{trees.length}</span>
        </div>
        <ul className="tree-list">
          {trees.map((t) => {
            const active = t._id === activeId;
            return (
              <li key={t._id}>
                <button
                  className={`tree-item ${active ? 'active' : ''}`}
                  onClick={() => {
                    setActiveId(t._id);
                    setDrawerOpen(false);
                  }}
                >
                  <span className="tree-mono">{initials(t.name)}</span>
                  <span className="tree-meta">
                    <b>{t.name}</b>
                    <small>{active && people.length ? plural(stats.members, 'member') : `Created ${fmtDate(t.createdAt)}`}</small>
                  </span>
                </button>
              </li>
            );
          })}
          {!trees.length && !error && !loading && <li className="side-empty">No trees yet</li>}
        </ul>

        <div className="side-foot">
          <div className="side-help">
            <p><Icon name="mouse" size={14} /> Click a person to open or close their family</p>
            <p><Icon name="hand" size={14} /> Right-click or long-press for options</p>
          </div>
          <button className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </aside>

      {/* ================= Main ================= */}
      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn hamburger" onClick={() => setDrawerOpen(true)} aria-label="Open menu">
              <Icon name="menu" size={20} />
            </button>
            <div className="title-block">
              <h1>{activeTree ? activeTree.name : 'Family Trees'}</h1>
              {activeTree && root && (
                <div className="chips">
                  <span className="chip"><Icon name="users" size={13} /> {plural(stats.members, 'member')}</span>
                  <span className="chip"><Icon name="layers" size={13} /> {plural(stats.generations, 'generation')}</span>
                </div>
              )}
            </div>
          </div>

          {activeTree && root && (
            <div className="topbar-right">
              <SearchBox people={people} byId={byId} onPick={goToPerson} />
              <div className="btn-group desktop-only">
                <button className="btn subtle" onClick={expandAll} title="Expand all">
                  <Icon name="expand" size={16} /> <span className="lbl">Expand</span>
                </button>
                <button className="btn subtle" onClick={collapseAll} title="Collapse all">
                  <Icon name="collapse" size={16} /> <span className="lbl">Collapse</span>
                </button>
              </div>
              <button className="btn primary add-btn" onClick={addMember} title={`Add a child under ${(selected || shownRoot)?.name}`}>
                <Icon name="plus" size={17} strokeWidth={2.2} />
                <span className="lbl">Add member</span>
              </button>
              <button className="icon-btn square" onClick={openTreeMenu} aria-label="Tree options">
                <Icon name="more" size={20} />
              </button>
            </div>
          )}
        </header>

        {error && (
          <div className="banner">
            <Icon name="alert" size={18} />
            <span>{error}</span>
            <button
              className="btn subtle"
              onClick={() => {
                if (trees.length) setReloadKey((k) => k + 1);
                else init();
              }}
            >
              Retry
            </button>
          </div>
        )}

        <section className="canvas-wrap">
          {shownRoot ? (
            <>
              <Canvas ref={canvas} zoom={zoom} setZoom={setZoom}>
                <ul className="tree-root">
                  <TreeNode
                    node={shownRoot}
                    expanded={expanded}
                    onToggle={toggle}
                    onContextMenu={openMenu}
                    selectedId={selectedId}
                    highlightId={highlightId}
                  />
                </ul>
              </Canvas>

              {focusId && (
                <nav className="crumbs" aria-label="Branch">
                  <span className="crumbs-label">Branch</span>
                  <button onClick={() => showBranch(null)} title="Whole tree"><Icon name="home" size={14} /></button>
                  {breadcrumb.map((n, i) => (
                    <span key={n._id} className="crumb">
                      <Icon name="chevronRight" size={12} />
                      {i === breadcrumb.length - 1 ? (
                        <b>{n.name}</b>
                      ) : (
                        <button onClick={() => showBranch(n.parentId ? n._id : null)}>{n.name}</button>
                      )}
                    </span>
                  ))}
                  <button className="crumbs-close" onClick={() => showBranch(null)} aria-label="Show whole tree">
                    <Icon name="close" size={14} />
                  </button>
                </nav>
              )}

              <div className="zoom-dock">
                <button onClick={() => stepZoom(-1)} aria-label="Zoom out"><Icon name="zoomOut" size={17} /></button>
                <button className="zoom-val" onClick={() => setZoom(1)} title="Reset to 100%">{Math.round(zoom * 100)}%</button>
                <button onClick={() => stepZoom(1)} aria-label="Zoom in"><Icon name="zoomIn" size={17} /></button>
                <span className="dock-sep" />
                <button onClick={() => canvas.current?.fit()} aria-label="Fit to screen" title="Fit to screen"><Icon name="fit" size={17} /></button>
              </div>

              {showHint && (
                <div className="hint">
                  <span className="hint-desktop">
                    <b>Click</b> to open a family · <b>Right-click</b> for options · <b>Drag</b> to move · <b>Ctrl + scroll</b> to zoom
                  </span>
                  <span className="hint-mobile">
                    <b>Tap</b> to open · <b>Long-press</b> for options · <b>Pinch</b> to zoom
                  </span>
                  <button onClick={hideHint} aria-label="Dismiss hint"><Icon name="close" size={13} /></button>
                </div>
              )}
            </>
          ) : loading ? (
            <div className="center-state">
              <span className="spinner big" />
              <p>Loading family tree…</p>
            </div>
          ) : (
            !error && (
              <div className="center-state empty">
                <div className="empty-art" aria-hidden="true">
                  <svg viewBox="0 0 220 150">
                    <path d="M110 46v24M50 70h120M50 70v22M110 70v22M170 70v22" />
                    <rect x="78" y="14" width="64" height="32" rx="10" className="gold" />
                    <rect x="22" y="92" width="56" height="30" rx="9" />
                    <rect x="82" y="92" width="56" height="30" rx="9" />
                    <rect x="142" y="92" width="56" height="30" rx="9" />
                  </svg>
                </div>
                <h2>Every family has a story</h2>
                <p>Create your first family tree to start recording your ancestors, their children and grandchildren.</p>
                <button className="btn primary lg" onClick={() => setModal({ type: 'tree' })}>
                  <Icon name="plus" size={18} strokeWidth={2.2} /> Create a family tree
                </button>
              </div>
            )
          )}
        </section>
      </main>

      {/* ================= Overlays ================= */}
      {menu?.node && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          header={
            <span className="avatars">
              <Avatar name={menu.node.name} gender={menu.node.gender} />
              {menu.node.spouse && <Avatar name={menu.node.spouse} />}
            </span>
          }
          title={menu.node.spouse ? `${menu.node.name} & ${menu.node.spouse}` : menu.node.name}
          subtitle={`Generation ${menu.node.gen} · ${menu.node.children.length} ${menu.node.children.length === 1 ? 'child' : 'children'}`}
          items={nodeMenu(menu.node)}
          onClose={closeMenu}
        />
      )}
      {menu?.kind === 'tree' && (
        <ContextMenu x={menu.x} y={menu.y} align="right" title={activeTree?.name} items={treeMenu} onClose={closeMenu} />
      )}

      {modal?.type === 'add' && (
        <PersonForm
          title="Add family member"
          subtitle={`Child of ${modal.node.name}${modal.node.spouse ? ' & ' + modal.node.spouse : ''}`}
          icon="plus"
          submitLabel="Add member"
          onSubmit={(form) => addChild(modal.node, form)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'edit' && (
        <PersonForm
          title="Edit details"
          subtitle={`Generation ${modal.node.gen}`}
          icon="edit"
          initial={modal.node}
          submitLabel="Save changes"
          onSubmit={(form) => editPerson(modal.node, form)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'tree' && <TreeForm onSubmit={createTree} onClose={() => setModal(null)} />}
      {modal?.type === 'confirm' && <ConfirmDialog {...modal} onClose={() => setModal(null)} />}
      {modal?.type === 'prompt' && <PromptDialog {...modal} onClose={() => setModal(null)} />}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <Icon name={t.type === 'error' ? 'alert' : 'check'} size={16} strokeWidth={2.2} />
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
