import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { isStoredFileUrl, resolveStoredFile } from '../../lib/storageUpload';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  fallbackSrc?: string;
}

const isVideoUrl = (url: string) =>
  /^data:video\//i.test(url) || /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackSrc,
  ...rest
}: SafeImageProps) {
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>('');
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    setUseFallback(false);
    setFailed(false);
  }, [src, fallbackSrc]);

  const activeSrc = useFallback && fallbackSrc ? fallbackSrc : src || fallbackSrc || '';

  const handleMediaError = () => {
    if (!useFallback && fallbackSrc && activeSrc !== fallbackSrc) {
      setUseFallback(true);
      return;
    }
    setFailed(true);
  };

  useEffect(() => {
    if (!activeSrc || !isStoredFileUrl(activeSrc)) {
      setResolvedUrl(null);
      setResolvedMime('');
      setResolving(false);
      return;
    }

    let cancelled = false;
    setResolving(true);
    setResolvedUrl(null);

    resolveStoredFile(activeSrc)
      .then((res) => {
        if (cancelled) return;
        setResolvedUrl(res.blobUrl);
        setResolvedMime(res.mimeType);
        setResolving(false);
      })
      .catch(() => {
        if (cancelled) return;
        setResolving(false);
        if (!useFallback && fallbackSrc && activeSrc !== fallbackSrc) {
          setUseFallback(true);
        } else {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeSrc, fallbackSrc, useFallback]);

  if (!activeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#222222] text-[#F5F0E8]/60 p-4 text-center ${className}`}
        role="img"
        aria-label={alt || fallbackTitle || 'Media preview'}
      >
        <ImageIcon className="w-7 h-7 text-[#FF7138] mb-2 opacity-80" />
        <span className="text-xs font-medium tracking-tight max-w-[180px] truncate">
          {fallbackTitle || alt || 'Creative Boost Visual'}
        </span>
      </div>
    );
  }

  if (isStoredFileUrl(activeSrc)) {
    if (resolving || !resolvedUrl) {
      return (
        <div
          className={`bg-[#222222] animate-pulse ${className}`}
          role="img"
          aria-label={alt || fallbackTitle || 'Loading visual'}
        />
      );
    }

    if (resolvedMime.startsWith('video/')) {
      return (
        <video
          src={resolvedUrl}
          aria-label={alt || fallbackTitle || 'Creative Boost reel'}
          autoPlay
          loop
          muted
          playsInline
          onError={handleMediaError}
          className={className}
        />
      );
    }

    return (
      <img
        src={resolvedUrl}
        alt={alt || 'Creative Boost visual'}
        onError={handleMediaError}
        className={className}
        {...rest}
      />
    );
  }

  if (isVideoUrl(activeSrc)) {
    return (
      <video
        src={activeSrc}
        aria-label={alt || fallbackTitle || 'Creative Boost reel'}
        autoPlay
        loop
        muted
        playsInline
        onError={handleMediaError}
        className={className}
      />
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt || 'Creative Boost visual'}
      referrerPolicy="no-referrer"
      onError={handleMediaError}
      className={className}
      {...rest}
    />
  );
}
