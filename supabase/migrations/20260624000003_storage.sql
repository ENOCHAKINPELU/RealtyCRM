-- ─── Migration: Supabase Storage bucket for property images ──────────────────
-- Run in Supabase SQL Editor AFTER 20260624000002_comprehensive.sql

-- Create the property-images storage bucket (public)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-images',
  'property-images',
  true,
  5242880,                         -- 5 MB per file
  ARRAY['image/jpeg','image/png','image/webp','image/avif']
)
ON CONFLICT (id) DO NOTHING;

-- RLS: anyone authenticated can read
DROP POLICY IF EXISTS "property_images_read" ON storage.objects;
CREATE POLICY "property_images_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'property-images' AND auth.uid() IS NOT NULL);

-- RLS: managers + admins can upload
DROP POLICY IF EXISTS "property_images_insert" ON storage.objects;
CREATE POLICY "property_images_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-images'
    AND auth.uid() IS NOT NULL
    AND (
      SELECT role FROM public.users WHERE id = auth.uid()
    ) IN ('administrator', 'sales_manager')
  );

-- RLS: managers + admins can delete
DROP POLICY IF EXISTS "property_images_delete" ON storage.objects;
CREATE POLICY "property_images_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-images'
    AND auth.uid() IS NOT NULL
    AND (
      SELECT role FROM public.users WHERE id = auth.uid()
    ) IN ('administrator', 'sales_manager')
  );
