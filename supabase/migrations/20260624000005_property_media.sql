-- Add videos column to properties
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS videos TEXT[] DEFAULT '{}';

-- ─── property-videos bucket ──────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-videos',
  'property-videos',
  true,
  104857600,    -- 100 MB per video
  ARRAY['video/mp4','video/webm','video/quicktime','video/x-msvideo','video/x-ms-wmv']
)
ON CONFLICT (id) DO NOTHING;

-- RLS: authenticated read
DROP POLICY IF EXISTS "property_videos_read" ON storage.objects;
CREATE POLICY "property_videos_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'property-videos' AND auth.uid() IS NOT NULL);

-- RLS: managers + admins upload
DROP POLICY IF EXISTS "property_videos_insert" ON storage.objects;
CREATE POLICY "property_videos_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-videos'
    AND auth.uid() IS NOT NULL
    AND (SELECT role FROM public.users WHERE id = auth.uid()) IN ('administrator', 'sales_manager')
  );

-- RLS: managers + admins delete
DROP POLICY IF EXISTS "property_videos_delete" ON storage.objects;
CREATE POLICY "property_videos_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-videos'
    AND auth.uid() IS NOT NULL
    AND (SELECT role FROM public.users WHERE id = auth.uid()) IN ('administrator', 'sales_manager')
  );
