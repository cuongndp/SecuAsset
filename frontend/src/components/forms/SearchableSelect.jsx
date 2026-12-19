import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';

function normalizeSearchText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function SearchableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Chọn hoặc nhập từ khóa để tìm...',
  emptyMessage = 'Không có dữ liệu',
  noMatchMessage = 'Không tìm thấy kết quả phù hợp',
  disabled = false,
  hasError = false,
  allowClear = true,
  className = '',
  size = 'md',
}) {
  const inputId = useId();
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState(null);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value ?? '')) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const kw = normalizeSearchText(query);
    if (!kw) return options;
    return options.filter((opt) => {
      const haystack = normalizeSearchText(
        [opt.label, opt.sublabel, opt.keywords].filter(Boolean).join(' ')
      );
      return haystack.includes(kw);
    });
  }, [options, query]);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = Math.min(260, Math.max(88, filteredOptions.length * 42 + 16));
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(260, (openUpward ? spaceAbove : spaceBelow) - 12));

    setMenuStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      maxHeight,
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 4, top: 'auto' }
        : { top: rect.bottom + 4, bottom: 'auto' }),
      zIndex: 70,
    });
  }, [filteredOptions.length]);

  useEffect(() => {
    if (!isOpen) return undefined;
    updatePosition();

    const handleScrollOrResize = () => updatePosition();
    const handleOutsideMouseDown = (e) => {
      if (
        containerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsOpen(false);
      setQuery('');
    };
    const handleCaptureKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        setQuery('');
        inputRef.current?.blur();
      }
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    document.addEventListener('mousedown', handleOutsideMouseDown);
    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      window.removeEventListener('keydown', handleCaptureKeyDown, true);
    };
  }, [isOpen, updatePosition]);

  const openDropdown = () => {
    if (disabled) return;
    setQuery('');
    setActiveIndex(0);
    setIsOpen(true);
  };

  const handleSelect = (opt) => {
    if (!opt || opt.disabled) return;
    onChange?.(String(opt.value));
    setIsOpen(false);
    setQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (disabled) return;
    onChange?.('');
    setQuery('');
    setActiveIndex(0);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      openDropdown();
      return;
    }
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredOptions[activeIndex] || filteredOptions[0];
      if (chosen) handleSelect(chosen);
    }
  };

  const sizeClass = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm';
  const displayValue = isOpen ? query : selectedOption?.label || '';
  const effectivePlaceholder = isOpen && selectedOption ? selectedOption.label : placeholder;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div
        className={`flex items-center w-full bg-white border rounded-[3px] transition-colors ${
          disabled
            ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
            : hasError
              ? 'border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
              : 'border-slate-300 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100'
        }`}
      >
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          disabled={disabled}
          value={displayValue}
          placeholder={effectivePlaceholder}
          onFocus={openDropdown}
          onClick={() => {
            if (!isOpen) openDropdown();
          }}
          onChange={(e) => {
            if (!isOpen) setIsOpen(true);
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full bg-transparent outline-none min-w-0 ${sizeClass} ${
            disabled ? 'cursor-not-allowed text-slate-500' : 'text-slate-900'
          } placeholder:text-slate-400`}
        />

        <div className="flex items-center gap-0.5 pr-2 shrink-0">
          {allowClear && !disabled && Boolean(selectedOption || query) && (
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Xóa lựa chọn"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (disabled) return;
              if (isOpen) {
                setIsOpen(false);
                setQuery('');
              } else {
                inputRef.current?.focus();
                openDropdown();
              }
            }}
            className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer disabled:cursor-not-allowed"
            aria-label="Mở danh sách"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {isOpen &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            role="listbox"
            className="bg-white border border-slate-200 rounded-sm shadow-lg overflow-y-auto py-1"
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-500">{emptyMessage}</div>
            ) : filteredOptions.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-500">{noMatchMessage}</div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value ?? '');
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(opt)}
                    className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      opt.disabled
                        ? 'opacity-50 cursor-not-allowed text-slate-400'
                        : isSelected
                          ? 'bg-blue-50 text-blue-800'
                          : isActive
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-xs text-slate-500 truncate">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
