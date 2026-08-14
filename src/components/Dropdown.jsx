import { useEffect, useRef, useState, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useSettings } from '../contexts/SettingsContext';

/**
 * Reusable accessible dropdown menu.
 *
 * Handles: outside-click + Escape close, keyboard navigation (↑/↓/Home/End/Enter),
 * smart RTL-aware positioning, focus management and ARIA roles.
 *
 * Usage:
 *   <Dropdown
 *     trigger={({ open, toggle, ref }) => (
 *       <button ref={ref} onClick={toggle} aria-expanded={open}>…</button>
 *     )}
 *     items={[
 *       { label: 'Rename', icon: <Pencil/>, onSelect: () => {} },
 *       { separator: true },
 *       { label: 'Delete', icon: <Trash2/>, danger: true, onSelect: () => {} },
 *     ]}
 *   />
 */
export default function Dropdown({ trigger, items, align = 'end' }) {
  const { lang } = useSettings();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const itemRefs = useRef([]);
  const isRtl = lang === 'ar';

  const selectableIndexes = items
    .map((it, i) => (it.separator ? -1 : i))
    .filter(i => i !== -1);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    setActiveIndex(-1);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const toggle = useCallback(() => setOpen(o => !o), []);

  // Anchor the portalled menu to the trigger (fixed positioning escapes any
  // scroll/overflow container) and keep it in sync on scroll/resize.
  const updateRect = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = r.bottom + 4;
    // `end` aligns the menu's near edge to the trigger's near edge (RTL-aware).
    const horiz = align === 'end'
      ? (isRtl ? { left: r.left } : { right: window.innerWidth - r.right })
      : (isRtl ? { right: window.innerWidth - r.right } : { left: r.left });
    setPos({ top, ...horiz });
  }, [align, isRtl]);

  useLayoutEffect(() => {
    if (!open) return;
    updateRect();
    window.addEventListener('scroll', updateRect, true);
    window.addEventListener('resize', updateRect);
    return () => {
      window.removeEventListener('scroll', updateRect, true);
      window.removeEventListener('resize', updateRect);
    };
  }, [open, updateRect]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target) &&
        triggerRef.current && !triggerRef.current.contains(e.target)
      ) {
        close(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open, close]);

  // Focus first item when opening
  useEffect(() => {
    if (open && selectableIndexes.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveIndex(selectableIndexes[0]);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Move DOM focus to the active item
  useEffect(() => {
    if (open && activeIndex >= 0) itemRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  const moveActive = (dir) => {
    if (!selectableIndexes.length) return;
    const pos = selectableIndexes.indexOf(activeIndex);
    const next = dir === 'next'
      ? selectableIndexes[(pos + 1) % selectableIndexes.length]
      : selectableIndexes[(pos - 1 + selectableIndexes.length) % selectableIndexes.length];
    setActiveIndex(next);
  };

  const onMenuKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); moveActive('next'); break;
      case 'ArrowUp':   e.preventDefault(); moveActive('prev'); break;
      case 'Home':      e.preventDefault(); setActiveIndex(selectableIndexes[0]); break;
      case 'End':       e.preventDefault(); setActiveIndex(selectableIndexes[selectableIndexes.length - 1]); break;
      case 'Escape':    e.preventDefault(); close(); break;
      case 'Tab':       close(false); break;
      default: break;
    }
  };

  const onTriggerKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    }
  };

  const handleSelect = (item) => {
    close();
    item.onSelect?.();
  };

  return (
    <div style={{ position: 'relative', display: 'inline-flex' }}>
      {trigger({ open, toggle, ref: triggerRef, onKeyDown: onTriggerKeyDown })}

      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          tabIndex={-1}
          onKeyDown={onMenuKeyDown}
          style={{
            position: 'fixed', top: pos.top,
            ...(pos.left != null ? { left: pos.left } : { right: pos.right }),
            zIndex: 1000, minWidth: '170px',
            backgroundColor: 'var(--surface-color)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden', padding: '0.25rem',
            animation: 'dropdownIn 0.14s ease',
          }}
        >
          {items.map((item, i) => item.separator ? (
            <div key={`sep-${i}`} role="separator" style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '0.25rem 0' }} />
          ) : (
            <button
              key={item.label}
              ref={el => (itemRefs.current[i] = el)}
              role="menuitem"
              tabIndex={-1}
              disabled={item.disabled}
              onClick={() => handleSelect(item)}
              onMouseEnter={() => setActiveIndex(i)}
              style={{
                width: '100%', padding: '0.6rem 0.75rem',
                background: activeIndex === i ? (item.danger ? 'rgba(239,68,68,0.1)' : 'rgba(127,127,127,0.12)') : 'none',
                border: 'none', borderRadius: 'var(--radius-sm)',
                cursor: item.disabled ? 'not-allowed' : 'pointer',
                opacity: item.disabled ? 0.5 : 1,
                display: 'flex', alignItems: 'center', gap: '0.6rem',
                color: item.danger ? 'var(--danger-color)' : 'var(--text-primary)',
                fontSize: '0.9rem', fontFamily: 'inherit', textAlign: 'start',
                transition: 'background 0.12s',
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>,
        document.body
      )}

      <style>{`
        @keyframes dropdownIn {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
