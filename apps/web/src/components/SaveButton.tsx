import { useTranslation } from 'react-i18next';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import { useSaveToggle } from '../hooks/useSave';

interface Props {
  propertyId: string;
  title: string;
  className?: string;
}

/** Heart toggle. Hidden for owners and admins (only tenants save listings). */
export default function SaveButton({ propertyId, title, className = '' }: Props) {
  const { t } = useTranslation();
  const { toggle, isSaved, canSave, pending } = useSaveToggle();
  if (!canSave) return null;
  const saved = isSaved(propertyId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(propertyId);
      }}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? t('card.unsave', { title }) : t('card.save', { title })}
      className={`flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-xl shadow transition hover:scale-105 hover:bg-white disabled:opacity-60 ${className}`}
    >
      {saved ? (
        <FaHeart className="text-pink-600" aria-hidden />
      ) : (
        <FaRegHeart className="text-gray-700" aria-hidden />
      )}
    </button>
  );
}
