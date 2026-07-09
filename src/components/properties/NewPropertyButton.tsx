'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Plus, Upload, X, ImageIcon, Film, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PROPERTY_TYPE_LABELS } from '@/lib/types';

interface MediaFile {
  file: File;
  preview: string;
  kind: 'image' | 'video';
}

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif'];
const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'avi', 'wmv'];

export function NewPropertyButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();

  function classifyFile(file: File): 'image' | 'video' | null {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (IMAGE_EXTS.includes(ext)) return 'image';
    if (VIDEO_EXTS.includes(ext)) return 'video';
    return null;
  }

  function addFiles(files: FileList | File[]) {
    const arr = Array.from(files);
    const valid: MediaFile[] = [];
    arr.forEach(file => {
      const kind = classifyFile(file);
      if (!kind) return;
      const preview = kind === 'image' ? URL.createObjectURL(file) : '';
      valid.push({ file, preview, kind });
    });
    setMedia(prev => [...prev, ...valid]);
  }

  function removeMedia(index: number) {
    setMedia(prev => {
      const updated = [...prev];
      if (updated[index].preview) URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const { data: { user } } = await supabase.auth.getUser();

    // Generate sequential property_id
    const { data: lastProp } = await supabase
      .from('properties')
      .select('property_id')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    const lastSeq = parseInt(lastProp?.property_id?.replace('PROP-', '') ?? '0');
    const property_id = `PROP-${String(lastSeq + 1).padStart(4, '0')}`;

    // Create the property and get back its UUID
    const { data: newProp, error } = await supabase
      .from('properties')
      .insert({
        property_id,
        name: form.get('name'),
        type: form.get('type'),
        location: form.get('location'),
        price: Number(form.get('price')),
        description: form.get('description') || null,
        status: 'available',
        created_by: user?.id,
      })
      .select('id')
      .single();

    if (error || !newProp) {
      setLoading(false);
      return;
    }

    // Upload media files if any
    if (media.length > 0) {
      setUploadProgress({ done: 0, total: media.length });
      for (let i = 0; i < media.length; i++) {
        const { file, kind } = media[i];
        const fd = new FormData();
        fd.append('file', file);
        fd.append('propertyId', newProp.id);
        const endpoint = kind === 'image' ? '/api/properties/images' : '/api/properties/videos';
        await fetch(endpoint, { method: 'POST', body: fd });
        setUploadProgress({ done: i + 1, total: media.length });
      }
    }

    // Cleanup previews
    media.forEach(m => { if (m.preview) URL.revokeObjectURL(m.preview); });

    setMedia([]);
    setUploadProgress(null);
    setLoading(false);
    setOpen(false);
    router.refresh();
    router.push(`/properties/${newProp.id}`);
  }

  function handleClose() {
    if (loading) return;
    media.forEach(m => { if (m.preview) URL.revokeObjectURL(m.preview); });
    setMedia([]);
    setUploadProgress(null);
    setOpen(false);
  }

  const typeOptions = Object.entries(PROPERTY_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }));
  const images = media.filter(m => m.kind === 'image');
  const videos = media.filter(m => m.kind === 'video');

  return (
    <>
      <Button onClick={() => setOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
        Add Property
      </Button>

      <Modal open={open} onClose={handleClose} title="Add New Property" size="lg">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* ── Property details ── */}
          <Input name="name" label="Property Name" required placeholder="Sunrise Estate – Block A" />
          <div className="grid grid-cols-2 gap-4">
            <Select name="type" label="Property Type" required options={typeOptions} />
            <Input name="location" label="Location" required placeholder="Lekki Phase 1, Lagos" />
          </div>
          <Input name="price" label="Price (₦)" type="number" required placeholder="25000000" />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Description</label>
            <textarea name="description" rows={3}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="3-bedroom apartment with ocean view…" />
          </div>

          {/* ── Photos & Videos ── */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Photos & Videos</p>

            {/* Drop zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                dragOver ? 'border-[#1E6FFF] bg-blue-50' : 'border-gray-300 hover:border-[#1E6FFF] hover:bg-gray-50'
              }`}
            >
              <Upload className="w-7 h-7 text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-gray-600">Click to add or drag & drop</p>
              <p className="text-xs text-gray-400 mt-1">
                Images: JPG, PNG, WebP · Videos: MP4, MOV, WebM (up to 100 MB)
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime,video/x-msvideo"
              className="hidden"
              onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }}
            />

            {/* Image previews */}
            {images.length > 0 && (
              <div className="mt-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <ImageIcon className="w-3.5 h-3.5 text-gray-400" />
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Photos ({images.length})</p>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {images.map((m, idx) => {
                    const globalIdx = media.indexOf(m);
                    return (
                      <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.preview} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeMedia(globalIdx)}
                          className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Video list */}
            {videos.length > 0 && (
              <div className="mt-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <Film className="w-3.5 h-3.5 text-gray-400" />
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Videos ({videos.length})</p>
                </div>
                <div className="space-y-1.5">
                  {videos.map((m, idx) => {
                    const globalIdx = media.indexOf(m);
                    return (
                      <div key={idx} className="flex items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Film className="w-4 h-4 text-gray-400 shrink-0" />
                          <span className="text-xs text-gray-700 truncate">{m.file.name}</span>
                          <span className="text-xs text-gray-400 shrink-0">
                            {(m.file.size / 1024 / 1024).toFixed(1)} MB
                          </span>
                        </div>
                        <button type="button" onClick={() => removeMedia(globalIdx)}
                          className="text-gray-400 hover:text-red-500 transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Upload progress */}
            {uploadProgress && (
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Uploading media…</span>
                  <span>{uploadProgress.done}/{uploadProgress.total}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1E6FFF] rounded-full transition-all duration-300"
                    style={{ width: `${(uploadProgress.done / uploadProgress.total) * 100}%` }}
                  />
                </div>
                {uploadProgress.done === uploadProgress.total && (
                  <p className="text-xs text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> All files uploaded
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" onClick={handleClose} className="flex-1" disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" loading={loading} className="flex-1">
              {media.length > 0 ? `Add Property + ${media.length} file${media.length > 1 ? 's' : ''}` : 'Add Property'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
