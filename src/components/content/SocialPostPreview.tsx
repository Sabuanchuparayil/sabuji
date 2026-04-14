'use client';

import { SafeImg } from '@/components/ui/SafeImg';

export type SocialPreviewPlatform =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'twitter'
  | 'tiktok'
  | string;

function normalizeHashtags(tags?: string[] | null): string {
  if (!tags?.length) return '';
  return tags
    .map((h) => (h.startsWith('#') ? h : `#${h.replace(/^#+/, '')}`))
    .join(' ');
}

export function SocialPostPreview({
  platform,
  title,
  caption,
  hashtags,
  imageUrl,
  videoUrl,
  accountName,
}: {
  platform: SocialPreviewPlatform;
  title?: string | null;
  caption: string;
  hashtags?: string[] | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  accountName?: string | null;
}) {
  const p = (platform || 'instagram').toLowerCase();
  const handle = accountName?.trim() || 'your_brand';
  const hashBlock = normalizeHashtags(hashtags);
  const bodyText = [caption?.trim() || '', hashBlock].filter(Boolean).join('\n\n');

  if (p === 'instagram') {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden max-w-[320px] mx-auto">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 dark:border-slate-800">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">{handle}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400">Instagram · Post</p>
          </div>
        </div>
        <div
          className={`bg-gray-100 dark:bg-slate-800 relative ${videoUrl ? 'aspect-[9/16] max-h-[420px] mx-auto' : 'aspect-square'}`}
        >
          {videoUrl ? (
            <video src={videoUrl} controls className="w-full h-full object-cover" />
          ) : imageUrl ? (
            <SafeImg src={imageUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400 dark:text-slate-500 px-4 text-center">
              Image preview
            </div>
          )}
        </div>
        <div className="p-3 text-sm text-gray-900 dark:text-slate-100 space-y-1">
          {title ? <p className="font-semibold leading-snug">{title}</p> : null}
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{bodyText || '…'}</p>
        </div>
      </div>
    );
  }

  if (p === 'facebook') {
    return (
      <div className="rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden max-w-[400px] mx-auto">
        <div className="flex items-center gap-2 px-3 py-2.5 bg-gray-50 dark:bg-slate-950 border-b border-gray-100 dark:border-slate-800">
          <div className="h-10 w-10 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-bold">
            {handle.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{handle}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400">Just now · 🌎</p>
          </div>
        </div>
        <div className="p-3 space-y-2">
          {title ? <p className="font-semibold text-gray-900 dark:text-slate-100">{title}</p> : null}
          <p className="text-[15px] text-gray-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-snug">{bodyText || '…'}</p>
        </div>
        {(videoUrl || imageUrl) && (
          <div className="bg-gray-100 dark:bg-slate-800 max-h-56 overflow-hidden">
            {videoUrl ? (
              <video src={videoUrl} controls className="w-full aspect-video object-cover max-h-56" />
            ) : (
              <SafeImg src={imageUrl!} alt="" className="w-full h-full object-cover max-h-56" />
            )}
          </div>
        )}
        <div className="px-3 py-2 border-t border-gray-100 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400">Like · Comment · Share</div>
      </div>
    );
  }

  if (p === 'linkedin') {
    return (
      <div className="rounded border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden max-w-[420px] mx-auto">
        <div className="flex items-start gap-2 px-3 py-3">
          <div className="h-12 w-12 rounded-sm bg-[#0a66c2] flex-shrink-0 flex items-center justify-center text-white font-bold text-lg">
            {handle.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{handle}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400">Promoting your brand · 1st</p>
          </div>
        </div>
        <div className="px-3 pb-3 space-y-2">
          {title ? <p className="text-[15px] font-semibold text-gray-900 dark:text-slate-100">{title}</p> : null}
          <p className="text-sm text-gray-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">{bodyText || '…'}</p>
        </div>
        {(videoUrl || imageUrl) && (
          <div className="border-t border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950">
            {videoUrl ? (
              <video src={videoUrl} controls className="w-full aspect-video max-h-64 object-cover" />
            ) : (
              <SafeImg src={imageUrl!} alt="" className="w-full max-h-64 object-cover" />
            )}
          </div>
        )}
        <div className="px-3 py-2 border-t border-gray-100 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400 flex gap-4">
          <span>Like</span>
          <span>Comment</span>
          <span>Repost</span>
          <span>Send</span>
        </div>
      </div>
    );
  }

  if (p === 'twitter' || p === 'x') {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 max-w-[420px] mx-auto overflow-hidden">
        <div className="flex gap-3 p-3">
          <div className="h-10 w-10 rounded-full bg-gray-900 flex-shrink-0 flex items-center justify-center text-white text-sm font-bold">
            {handle.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-bold text-gray-900 dark:text-slate-100">{handle}</span>
              <span className="text-gray-500 dark:text-slate-400 ml-1">@{(handle || 'handle').replace(/\s+/g, '').toLowerCase()}</span>
            </p>
            {title ? <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 mt-1">{title}</p> : null}
            <p className="text-[15px] text-gray-900 dark:text-slate-100 mt-1 whitespace-pre-wrap break-words leading-snug">{bodyText || '…'}</p>
            {(videoUrl || imageUrl) && (
              <div className="mt-2 rounded-lg overflow-hidden border border-gray-200 dark:border-slate-700">
                {videoUrl ? (
                  <video src={videoUrl} controls className="w-full aspect-video max-h-64 object-cover" />
                ) : (
                  <SafeImg src={imageUrl!} alt="" className="w-full max-h-64 object-cover" />
                )}
              </div>
            )}
            <div className="mt-3 flex gap-6 text-gray-500 dark:text-slate-400 text-xs">
              <span>Reply</span>
              <span>Repost</span>
              <span>Like</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (p === 'tiktok') {
    return (
      <div className="rounded-xl border border-gray-800 bg-black text-white max-w-[280px] mx-auto overflow-hidden">
        <div className="aspect-[9/16] bg-gray-900 relative flex items-center justify-center">
          {videoUrl ? (
            <video src={videoUrl} controls className="relative z-20 w-full h-full object-cover" />
          ) : imageUrl ? (
            <SafeImg src={imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-90" />
          ) : (
            <div className="relative z-10 p-3 text-center text-xs text-white/80">Video preview</div>
          )}
          <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent pointer-events-none z-10">
            <p className="text-sm font-semibold">@{handle.replace(/\s+/g, '').toLowerCase()}</p>
            {title ? <p className="text-xs font-medium mt-1 line-clamp-2">{title}</p> : null}
            <p className="text-xs mt-1 line-clamp-4 whitespace-pre-wrap">{caption}</p>
            {hashBlock ? <p className="text-xs text-cyan-300 mt-1 line-clamp-2">{hashBlock}</p> : null}
          </div>
        </div>
      </div>
    );
  }

  if (p === 'youtube') {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden max-w-[400px] mx-auto">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 dark:border-slate-800 bg-red-50 dark:bg-red-950/40">
          <div className="h-8 w-8 rounded-full bg-red-600 flex items-center justify-center text-white text-[10px] font-bold">YT</div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">{handle}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400">YouTube</p>
          </div>
        </div>
        {videoUrl ? (
          <video src={videoUrl} controls className="w-full aspect-video object-cover bg-black" />
        ) : imageUrl ? (
          <SafeImg src={imageUrl} alt="" className="w-full aspect-video object-cover bg-gray-100 dark:bg-slate-800" />
        ) : (
          <div className="aspect-video bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-xs text-gray-400 dark:text-slate-500">Video preview</div>
        )}
        <div className="p-3 text-sm text-gray-900 dark:text-slate-100 space-y-1">
          {title ? <p className="font-semibold leading-snug">{title}</p> : null}
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{bodyText || '…'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm max-w-md mx-auto">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase mb-2">{platform}</p>
      {title ? <p className="font-semibold text-gray-900 dark:text-slate-100 mb-1">{title}</p> : null}
      <p className="text-sm text-gray-800 dark:text-slate-200 whitespace-pre-wrap break-words">{bodyText || '…'}</p>
      {videoUrl ? (
        <video src={videoUrl} controls className="mt-3 rounded-lg max-h-48 w-full object-cover aspect-video" />
      ) : imageUrl ? (
        <SafeImg src={imageUrl} alt="" className="mt-3 rounded-lg max-h-48 w-full object-cover" />
      ) : null}
    </div>
  );
}
