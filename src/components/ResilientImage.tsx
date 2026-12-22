import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  priority?: boolean;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackSubtitle,
  priority = false,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#F6F6F7] p-6 text-center dark:bg-[#161619] ${className}`}
      >
        <div className="h-1 w-10 bg-[#E11B22]" />
        <p className="mt-3 font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
          {fallbackTitle ?? alt}
        </p>
        {fallbackSubtitle && (
          <p className="mt-1 font-mono text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
            {fallbackSubtitle}
          </p>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
