import { useState } from 'react';
import { Layers } from 'lucide-react';
import { SPECIMEN_PHOTOS } from '../data/specimenMedia.ts';
import type { RockRecord } from '../types.ts';

interface SpecimenVisualProps {
  rock: RockRecord;
  className?: string;
  alt?: string;
}

export function SpecimenVisual({ rock, className = '', alt }: SpecimenVisualProps) {
  const [imgError, setImgError] = useState(false);
  const photoUrl = SPECIMEN_PHOTOS[rock.key];

  if (photoUrl && !imgError) {
    return (
      <img
        src={photoUrl}
        alt={alt ?? `${rock.name} geological hand specimen`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center bg-slate-200 px-4 text-center text-slate-600 ${className}`}
    >
      <Layers className="mb-2 h-6 w-6 text-slate-500" />
      <span className="text-sm font-semibold text-slate-800">{rock.name}</span>
      <span className="mt-0.5 font-mono text-[11px] text-slate-500">{rock.texture}</span>
    </div>
  );
}
