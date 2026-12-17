import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  mediaType?: 'image' | 'video';
  className?: string;
}

export const MediaFrame: React.FC<MediaFrameProps> = ({
  src,
  alt,
  mediaType = 'image',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src, mediaType]);

  if (!src || failed) {
    if (className.includes('rounded-full')) {
      const cleanInitial = (alt || 'M').replace(/^@/, '').trim().charAt(0).toUpperCase() || 'M';
      return (
        <div
          aria-label={alt || 'User avatar'}
          className={`flex items-center justify-center bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3] font-semibold text-xs select-none ${className}`}
        >
          {cleanInitial}
        </div>
      );
    }
    if (!src && alt.toLowerCase().endsWith('cover')) {
      return (
        <div
          aria-hidden="true"
          className={`bg-gradient-to-br from-[#F3E4E8] via-[#FAF7F3] to-[#EDE5E5] dark:from-[#35232C] dark:via-[#211A1E] dark:to-[#171215] ${className}`}
        />
      );
    }
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3E4E8] via-[#FAF7F3] to-[#EDE5E5] dark:from-[#35232C] dark:via-[#211A1E] dark:to-[#171215] text-[#6E3449] dark:text-[#D48DA3] p-6 ${className}`}
      >
        <ImageIcon className="w-8 h-8 opacity-70 mb-2" />
        <span className="text-xs font-medium text-[#8A7D82] dark:text-[#B2A3A9] text-center max-w-[200px] truncate">
          {alt || 'MISTI Visual'}
        </span>
      </div>
    );
  }

  if (mediaType === 'video') {
    return (
      <video
        src={src}
        controls
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        className={`bg-black/90 ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};
