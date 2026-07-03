import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';

const AutocompleteDropdown = ({
  options = [],
  value = '',
  onChange,
  labelKey = 'name',
  valueKey = 'id',
  secondaryLabelKey = '',
  placeholder = '-- Select --',
  disabled = false,
  required = false,
  noRecordsText = 'No records available'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Sync search input text with value changes
  useEffect(() => {
    const selectedOption = options.find(o => String(o[valueKey]) === String(value));
    if (selectedOption) {
      setSearch(selectedOption[labelKey]);
    } else {
      setSearch('');
    }
  }, [value, options, labelKey, valueKey]);

  // Filter options based on search query
  const filteredOptions = options.filter(option => {
    const mainText = String(option[labelKey] || '').toLowerCase();
    const secondaryText = secondaryLabelKey ? String(option[secondaryLabelKey] || '').toLowerCase() : '';
    const query = search.toLowerCase();
    return mainText.includes(query) || secondaryText.includes(query);
  });

  // Reset highlight index when filter changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [search]);

  // Click away listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        // Revert search text to match the selected value
        const selectedOption = options.find(o => String(o[valueKey]) === String(value));
        setSearch(selectedOption ? selectedOption[labelKey] : '');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, options, labelKey, valueKey]);

  const handleSelect = (option) => {
    onChange(option[valueKey], option);
    setSearch(option[labelKey]);
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else if (filteredOptions.length > 0) {
        setHighlightedIndex(prev => (prev + 1) % filteredOptions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen && filteredOptions.length > 0) {
        setHighlightedIndex(prev => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      }
    } else if (e.key === 'Enter') {
      if (isOpen) {
        e.preventDefault();
        if (filteredOptions[highlightedIndex]) {
          handleSelect(filteredOptions[highlightedIndex]);
        }
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          required={required && !value}
          value={search}
          placeholder={placeholder}
          onFocus={() => {
            setIsOpen(true);
            setSearch('');
          }}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-3 pr-8 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
        />
        <div className="absolute right-2.5 pointer-events-none text-slate-500">
          <ChevronDown className="h-4 w-4" />
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-slate-900 border border-slate-800 rounded-xl shadow-xl max-h-48 overflow-y-auto scrollbar-thin">
          {options.length === 0 ? (
            <div className="px-3 py-3 text-xs text-slate-500 text-center italic">
              {noRecordsText}
            </div>
          ) : filteredOptions.length === 0 ? (
            <div className="px-3 py-3 text-xs text-slate-500 text-center italic">
              No matching records
            </div>
          ) : (
            filteredOptions.map((option, idx) => {
              const isSelected = String(option[valueKey]) === String(value);
              const isHighlighted = idx === highlightedIndex;
              return (
                <div
                  key={String(option[valueKey])}
                  onMouseDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => handleSelect(option)}
                  className={`px-3 py-2 text-xs cursor-pointer transition-colors flex items-center justify-between ${
                    isHighlighted
                      ? 'bg-indigo-600 text-white'
                      : isSelected
                      ? 'bg-indigo-600/20 text-indigo-400 font-semibold'
                      : 'text-slate-300 hover:bg-slate-850 hover:text-slate-200'
                  }`}
                >
                  <div className="flex flex-col text-left">
                    <span className="font-medium">{option[labelKey]}</span>
                    {secondaryLabelKey && option[secondaryLabelKey] && (
                      <span className={`text-[9px] mt-0.5 ${isHighlighted ? 'text-indigo-200' : 'text-slate-500'}`}>
                        {option[secondaryLabelKey]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default AutocompleteDropdown;
