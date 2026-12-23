import {Check, ChevronDown, Search, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';

export interface ComboBoxOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  keywords?: string;
}

interface SearchableComboBoxProps {
  options: ComboBoxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  compact?: boolean;
  align?: 'start' | 'end';
  ariaLabel?: string;
}

export function SearchableComboBox({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  emptyText = 'No results',
  label,
  className = '',
  disabled = false,
  compact = false,
  align = 'start',
  ariaLabel,
}: SearchableComboBoxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel ?? '').toLowerCase().includes(q) ||
        (opt.badge ?? '').toLowerCase().includes(q) ||
        (opt.keywords ?? '').toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [filtered.length, open]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function selectOption(opt: ComboBoxOption) {
    onChange(opt.value);
    setQuery('');
    setOpen(false);
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (e.key === 'Enter' && filtered[highlightIndex]) {
      e.preventDefault();
      selectOption(filtered[highlightIndex]);
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ?? label ?? placeholder}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white text-start transition-colors hover:border-blue-400 focus:border-blue-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          compact ? 'h-9 px-2.5 text-xs' : 'min-h-[42px] px-3 py-2 text-xs sm:text-sm'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selected?.badge && (
            <span className="inline-flex h-6 min-w-[1.75rem] shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 px-1.5 font-mono-nums text-[11px] font-bold text-slate-900">
              {selected.badge}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">
            {selected ? (
              <span className="font-semibold text-slate-900">{selected.label}</span>
            ) : (
              <span className="text-slate-400">{placeholder}</span>
            )}
            {!compact && selected?.sublabel && (
              <span className="ms-2 text-[11px] font-normal text-slate-500">
                {selected.sublabel}
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute top-full z-[60] mt-1.5 w-full min-w-[230px] max-w-[92vw] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl ${
            align === 'end' ? 'end-0' : 'start-0'
          }`}
        >
          <div className="relative border-b border-slate-200 bg-slate-50 p-2">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={searchPlaceholder}
              className="w-full rounded-md border border-slate-300 bg-white py-1.5 ps-8 pe-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute end-3.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                aria-label="Clear"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-slate-500">{emptyText}</li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIndex;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightIndex(idx)}
                      onClick={() => selectOption(opt)}
                      className={`flex w-full items-center justify-between gap-2.5 px-3 py-2 text-start text-xs transition-colors ${
                        isSelected
                          ? 'bg-blue-50/90 text-blue-950'
                          : isHighlighted
                            ? 'bg-slate-100/90 text-slate-900'
                            : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 flex-1">
                        {opt.badge && (
                          <span className="inline-flex h-6 min-w-[2.1rem] shrink-0 items-center justify-center rounded border border-slate-200 bg-white px-1 font-mono-nums text-[10px] font-bold text-slate-900">
                            {opt.badge}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold truncate">{opt.label}</span>
                          {opt.sublabel && (
                            <span className="block font-mono-nums text-[10px] text-slate-500 truncate">
                              {opt.sublabel}
                            </span>
                          )}
                        </span>
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-blue-700" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
