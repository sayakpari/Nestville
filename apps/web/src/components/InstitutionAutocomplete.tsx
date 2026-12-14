import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Institution } from '@nestville/shared';
import { useInstitutions } from '../hooks/useInstitutions';
import { useDismiss } from '../hooks/useDismiss';

interface Props {
  label: string;
  placeholder?: string;
  labelClassName?: string;
  inputClassName?: string;
  initialText?: string;
  /** Called with the chosen institution, or null + the free text the user typed. */
  onSelect: (inst: Institution | null, text: string) => void;
}

const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Accessible combobox (WAI-ARIA 1.2 pattern) over the seeded colleges and offices. */
export default function InstitutionAutocomplete({
  label,
  placeholder,
  labelClassName,
  inputClassName,
  initialText = '',
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const id = useId();
  const listId = `${id}-list`;
  const { data = [], isError } = useInstitutions();
  const [text, setText] = useState(initialText);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  const matches = useMemo(() => {
    const q = normalise(text);
    if (!q) return data;
    return data.filter((i) => normalise(`${i.name} ${i.shortName} ${i.address}`).includes(q));
  }, [data, text]);

  const choose = (inst: Institution) => {
    setText(inst.name);
    setOpen(false);
    setActive(-1);
    onSelect(inst, inst.name);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && open && active >= 0 && matches[active]) {
      e.preventDefault();
      choose(matches[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <label htmlFor={id} className={labelClassName ?? 'block text-sm text-gray-700'}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        className={inputClassName}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
          onSelect(null, e.target.value);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-auto rounded-lg border border-gray-200 bg-white py-1 text-left text-gray-900 shadow-lg"
        >
          {matches.map((inst, i) => (
            <li
              key={inst.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer px-3 py-2 min-h-[44px] ${i === active ? 'bg-purple-100' : 'hover:bg-purple-50'}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(inst);
              }}
            >
              <span className="block font-medium">{inst.name}</span>
              <span className="block text-xs text-gray-500">
                {inst.type === 'office' ? t('search.office') : t('search.college')} · {inst.address}
              </span>
            </li>
          ))}
        </ul>
      )}
      {isError && <span className="sr-only">{t('common.loadError')}</span>}
    </div>
  );
}
