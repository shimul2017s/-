import { useState } from 'react';
import { Film, ImageIcon } from 'lucide-react';
import type { TopicMediaType } from '../types';
import { getYouTubeEmbedUrl, isDirectVideoUrl } from '../utils/media';

interface MediaViewerProps {
  mediaType: TopicMediaType;
  mediaUrl: string;
  title: string;
  className?: string;
  aspectClass?: string;
  allowVideoPlayback?: boolean;
}

export function MediaViewer({
  mediaType,
  mediaUrl,
  title,
  className = '',
  aspectClass = 'aspect-[4/3]',
  allowVideoPlayback = true,
}: MediaViewerProps) {
  const [failed, setFailed] = useState(false);

  const fallback = (
    <div
      className={`w-full ${aspectClass} bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex flex-col items-center justify-center text-slate-300 px-6 text-center ${className}`}
    >
      {mediaType === 'video' ? (
        <Film className="w-8 h-8 mb-2 text-slate-400" />
      ) : (
        <ImageIcon className="w-8 h-8 mb-2 text-slate-400" />
      )}
      <p className="text-sm font-medium text-slate-200 line-clamp-2 max-w-xs">
        {title}
      </p>
    </div>
  );

  if (!mediaUrl || mediaType === 'none' || failed) {
    return fallback;
  }

  if (mediaType === 'video') {
    const ytEmbed = getYouTubeEmbedUrl(mediaUrl);
    if (allowVideoPlayback && ytEmbed) {
      return (
        <div className={`w-full ${aspectClass} bg-slate-950 overflow-hidden ${className}`}>
          <iframe
            src={ytEmbed}
            title={title}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }

    if (allowVideoPlayback && isDirectVideoUrl(mediaUrl)) {
      return (
        <div className={`w-full ${aspectClass} bg-slate-950 overflow-hidden ${className}`}>
          <video
            src={mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
            onError={() => setFailed(true)}
          />
        </div>
      );
    }

    // Card preview for video topics
    return (
      <div
        className={`relative w-full ${aspectClass} bg-slate-900 flex flex-col items-center justify-center text-white overflow-hidden ${className}`}
      >
        <Film className="w-9 h-9 mb-2 text-slate-200" />
        <span className="text-xs font-medium text-slate-300">ভিডিও টপিক</span>
      </div>
    );
  }

  return (
    <div className={`w-full ${aspectClass} bg-slate-100 overflow-hidden ${className}`}>
      <img
        src={mediaUrl}
        alt={title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
