import { useState } from 'react';
import type { FestivalImageAsset } from '../data/festivalData';

interface ResilientImageProps {
  asset: FestivalImageAsset;
  className?: string;
  overlayClassName?: string;
}

export function ResilientImage({
  asset,
  className = 'w-full h-full object-cover',
  overlayClassName,
}: ResilientImageProps) {
  const [src, setSrc] = useState(asset.primary);
  const [failedAll, setFailedAll] = useState(false);

  const handleError = () => {
    if (src === asset.primary && asset.fallback) {
      setSrc(asset.fallback);
    } else {
      setFailedAll(true);
    }
  };

  if (failedAll) {
    return (
      <div
        role="img"
        aria-label={asset.alt}
        className={`${className} bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-lowest flex items-center justify-center`}
      >
        <span className="material-symbols-outlined text-4xl text-secondary/40">landscape</span>
      </div>
    );
  }

  return (
    <>
      <img
        src={src}
        alt={asset.alt}
        referrerPolicy="no-referrer"
        onError={handleError}
        className={className}
      />
      {overlayClassName ? <div className={overlayClassName} /> : null}
    </>
  );
}
