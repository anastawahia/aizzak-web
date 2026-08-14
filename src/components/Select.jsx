import { useEffect, useRef, useState, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Accessible custom select / listbox.
 *
 * Supports per-option descriptions, an optional leading icon, RTL layout,
 * keyboard navigation (↑/↓/Home/End/Enter/Esc/type-ahead) and outside-click close.
 *
 * Usage:
 *   <Select
 *     value={value}
 *     onChange={setValue}
 *     options={[{ value, label, desc?, icon? }]}
 *   />
 */
export default function Select({ value, onChange, options, placeholder, disabled }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [rect, setRect] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const optionRefs = useRef([]);
  const typeahead = useRef({ str: '', timer: null });

  const selected = options.find(o => o.value === value);
  const selectedIndex = options.findIndex(o => o.value === value);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    setActiveIndex(-1);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Anchor the portal listbox to the trigger; keep it in sync on scroll/resize.
  const updateRect = useCallback(() => {
    const el = triggerRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      setRect({ top: r.bottom + 4, left: r.left, width: r.width });
    }
  }, []);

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

  // Outside click (account for the portalled list living outside rootRef)
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (
        rootRef.current && !rootRef.current.contains(e.target) &&
        listRef.current && !listRef.current.contains(e.target)
      ) close(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open, close]);

  // When opening, highlight the currently selected option
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  // Clear any pending type-ahead timer when the component unmounts.
  useEffect(() => () => clearTimeout(typeahead.current.timer), []);

  const move = (dir) => {
    setActiveIndex(i => {
      const n = options.length;
      if (dir === 'next') return (i + 1) % n;
      if (dir === 'prev') return (i - 1 + n) % n;
      if (dir === 'first') return 0;
      return n - 1;
    });
  };

  const commit = (i) => {
    if (i >= 0 && i < options.length && !options[i].disabled) {
      onChange(options[i].value);
      close();
    }
  };

  const onTypeahead = (key) => {
    const ta = typeahead.current;
    clearTimeout(ta.timer);
    ta.str += key.toLowerCase();
    const match = options.findIndex(o => o.label.toLowerCase().startsWith(ta.str));
    if (match >= 0) setActiveIndex(match);
    ta.timer = setTimeout(() => { ta.str = ''; }, 600);
  };

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); move('next'); break;
      case 'ArrowUp':   e.preventDefault(); move('prev'); break;
      case 'Home':      e.preventDefault(); move('first'); break;
      case 'End':       e.preventDefault(); move('last'); break;
      case 'Enter':
      case ' ':         e.preventDefault(); commit(activeIndex); break;
      case 'Escape':    e.preventDefault(); close(); break;
      case 'Tab':       close(false); break;
      default:
        if (e.key.length === 1) onTypeahead(e.key);
        break;
    }
  };

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => !disabled && setOpen(o => !o)}
        onKeyDown={onKeyDown}
        className="input-field"
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '0.5rem', cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'start', fontFamily: 'inherit', opacity: disabled ? 0.6 : 1,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
          {selected?.icon}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {selected ? selected.label : <span style={{ color: 'var(--text-secondary)' }}>{placeholder}</span>}
          </span>
        </span>
        <ChevronDown
          size={18}
          style={{ flexShrink: 0, color: 'var(--text-secondary)', transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }}
        />
      </button>

      {open && rect && createPortal(
        <ul
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          onKeyDown={onKeyDown}
          style={{
            position: 'fixed', top: rect.top, left: rect.left, width: rect.width, zIndex: 1000,
            listStyle: 'none', margin: 0, padding: '0.25rem',
            maxHeight: '260px', overflowY: 'auto',
            backgroundColor: 'var(--surface-color)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            animation: 'selectIn 0.14s ease',
          }}
        >
          {options.map((opt, i) => {
            const isSelected = opt.value === value;
            const isActive = i === activeIndex;
            return (
              <li
                key={opt.value}
                ref={el => (optionRefs.current[i] = el)}
                role="option"
                aria-selected={isSelected}
                onClick={() => commit(i)}
                onMouseEnter={() => setActiveIndex(i)}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: '0.6rem',
                  padding: '0.6rem 0.7rem', borderRadius: 'var(--radius-sm)',
                  cursor: opt.disabled ? 'not-allowed' : 'pointer',
                  opacity: opt.disabled ? 0.5 : 1,
                  background: isActive ? 'rgba(59,130,246,0.12)' : 'none',
                  transition: 'background 0.12s',
                }}
              >
                {opt.icon && <span style={{ flexShrink: 0, marginTop: '0.1rem' }}>{opt.icon}</span>}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: '0.9rem', fontWeight: isSelected ? 600 : 500, color: 'var(--text-primary)' }}>
                    {opt.label}
                  </span>
                  {opt.desc && (
                    <span style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                      {opt.desc}
                    </span>
                  )}
                </span>
                {isSelected && <Check size={16} color="var(--primary-color)" style={{ flexShrink: 0, marginTop: '0.15rem' }} />}
              </li>
            );
          })}
        </ul>,
        document.body
      )}

      <style>{`
        @keyframes selectIn {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
