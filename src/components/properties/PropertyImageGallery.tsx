'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Trash2, ChevronLeft, ChevronRight, X, Loader2, Film, Upload } from 'lucide-react';
import Image from 'next/image';

interface PropertyImageGalleryProps {
  propertyId: string;
  images: string[];
  videos?: string[];
  canEdit: boolean;
}

export function PropertyImageGallery({
  propertyId,
  images: initialImages,
  videos: initialVideos = [],
  canEdit,
}: PropertyImageGalleryProps) {
  const [images, setImages] = useState(initialImages);
  const [videos, setVideos] = useState(initialVideos);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const imageRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function handleUpload(file: File, kind: 'image' | 'video') {
    setUploading(true);
    setError('');
    const form = new FormData();
    form.append('file', file);
    form.append('propertyId', propertyId);
    const endpoint = kind === 'image' ? '/api/properties/images' : '/api/properties/videos';
    const res = await fetch(endpoint, { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? 'Upload failed');
    } else {
      if (kind === 'image') setImages(prev => [...prev, data.url]);
      else setVideos(prev => [...prev, data.url]);
      router.refresh();
    }
    setUploading(false);
  }

  async function deleteImage(url: string) {
    if (!confirm('Remove this photo?')) return;
    const res = await fetch('/api/properties/images', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, url }),
    });
    if (res.ok) { setImages(prev => prev.filter(u => u !== url)); router.refresh(); }
  }

  async function deleteVideo(url: string) {
    if (!confirm('Remove this video?')) return;
    const res = await fetch('/api/properties/videos', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, url }),
    });
    if (res.ok) { setVideos(prev => prev.filter(u => u !== url)); router.refresh(); }
  }

  function prevImage() { setLightbox(i => i !== null ? (i - 1 + images.length) % images.length : null); }
  function nextImage() { setLightbox(i => i !== null ? (i + 1) % images.length : null); }

  return (
    <div className="space-y-6">
      {/* ── PHOTOS ── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Photos</p>
          {canEdit && (
            <>
              <input ref={imageRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden"
                onChange={e => { if (e.target.files?.[0]) handleUpload(e.target.files[0], 'image'); e.target.value = ''; }} />
              <button onClick={() => imageRef.current?.click()} disabled={uploading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E6FFF] hover:underline disabled:opacity-50">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                Add Photo
              </button>
            </>
          )}
        </div>

        {images.length === 0 ? (
          <div
            onClick={canEdit ? () => imageRef.current?.click() : undefined}
            className={`border-2 border-dashed border-gray-200 rounded-xl py-10 text-center text-gray-400 ${canEdit ? 'cursor-pointer hover:border-[#1E6FFF] hover:bg-blue-50/30 transition-colors' : ''}`}
          >
            <ImagePlus className="w-7 h-7 mx-auto mb-2 opacity-30" />
            <p className="text-sm">{canEdit ? 'Click to upload the first photo' : 'No photos yet'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {images.map((url, idx) => (
              <div key={url} className="relative group aspect-video rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                <Image src={url} alt={`Photo ${idx + 1}`} fill
                  className="object-cover cursor-pointer transition-transform group-hover:scale-105"
                  onClick={() => setLightbox(idx)} sizes="(max-width: 640px) 50vw, 33vw" />
                {canEdit && (
                  <button onClick={() => deleteImage(url)}
                    className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-white/90 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-red-50">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            {canEdit && (
              <button onClick={() => imageRef.current?.click()}
                className="aspect-video rounded-xl border-2 border-dashed border-gray-200 hover:border-[#1E6FFF] hover:bg-blue-50/30 transition-colors flex flex-col items-center justify-center gap-1 text-gray-400 hover:text-[#1E6FFF]">
                <Upload className="w-5 h-5" />
                <span className="text-xs font-semibold">Add more</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── VIDEOS ── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Videos</p>
          {canEdit && (
            <>
              <input ref={videoRef} type="file"
                accept="video/mp4,video/webm,video/quicktime,video/x-msvideo"
                className="hidden"
                onChange={e => { if (e.target.files?.[0]) handleUpload(e.target.files[0], 'video'); e.target.value = ''; }} />
              <button onClick={() => videoRef.current?.click()} disabled={uploading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E6FFF] hover:underline disabled:opacity-50">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
                Add Video
              </button>
            </>
          )}
        </div>

        {videos.length === 0 ? (
          <div
            onClick={canEdit ? () => videoRef.current?.click() : undefined}
            className={`border-2 border-dashed border-gray-200 rounded-xl py-10 text-center text-gray-400 ${canEdit ? 'cursor-pointer hover:border-[#1E6FFF] hover:bg-blue-50/30 transition-colors' : ''}`}
          >
            <Film className="w-7 h-7 mx-auto mb-2 opacity-30" />
            <p className="text-sm">{canEdit ? 'Click to upload a property video tour' : 'No videos yet'}</p>
            {canEdit && <p className="text-xs mt-1">MP4, MOV, WebM — up to 100 MB</p>}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {videos.map((url, idx) => (
              <div key={url} className="relative group rounded-xl overflow-hidden bg-gray-900 border border-gray-200">
                <video
                  src={url}
                  controls
                  preload="metadata"
                  className="w-full aspect-video object-contain"
                />
                {canEdit && (
                  <button onClick={() => deleteVideo(url)}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-red-400 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <p className="text-xs text-gray-400 px-2 py-1 bg-black/50 text-center">Video {idx + 1}</p>
              </div>
            ))}
            {canEdit && (
              <button onClick={() => videoRef.current?.click()}
                className="aspect-video rounded-xl border-2 border-dashed border-gray-200 hover:border-[#1E6FFF] hover:bg-blue-50/30 transition-colors flex flex-col items-center justify-center gap-1 text-gray-400 hover:text-[#1E6FFF]">
                <Upload className="w-5 h-5" />
                <span className="text-xs font-semibold">Add video</span>
              </button>
            )}
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      {/* ── Photo lightbox ── */}
      {lightbox !== null && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={() => setLightbox(null)}>
          <button onClick={e => { e.stopPropagation(); setLightbox(null); }}
            className="absolute top-4 right-4 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors">
            <X className="w-5 h-5" />
          </button>
          {images.length > 1 && (
            <>
              <button onClick={e => { e.stopPropagation(); prevImage(); }}
                className="absolute left-4 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors">
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button onClick={e => { e.stopPropagation(); nextImage(); }}
                className="absolute right-16 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors">
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}
          <div className="relative w-full max-w-4xl max-h-[85vh] mx-8" onClick={e => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[lightbox]} alt={`Photo ${lightbox + 1}`}
              className="w-full h-full object-contain rounded-xl max-h-[85vh]" />
            <p className="absolute bottom-3 left-1/2 -translate-x-1/2 text-white/60 text-xs bg-black/30 px-3 py-1 rounded-full">
              {lightbox + 1} / {images.length}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
