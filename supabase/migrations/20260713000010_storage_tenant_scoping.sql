-- ─── Multi-tenant SaaS conversion, step 10: storage tenant scoping ──────────
-- Partial isolation (confirmed scope): block cross-tenant upload/delete by
-- requiring objects to live under a `{company_id}/...` path prefix. Reads
-- stay on public URLs for now — both buckets are `public: true` and the app
-- uses getPublicUrl(), so SELECT policies here govern the authenticated
-- download path only, not the public one. Full read isolation would need
-- private buckets + signed URLs, a separate, larger change (flagged, not
-- built here).
--
-- Companion app change required: src/app/api/properties/images/route.ts and
-- .../videos/route.ts must upload to `{company_id}/{propertyId}/{filename}`
-- instead of `{propertyId}/{filename}`. Existing E-Tech objects need a
-- one-time move to the new prefix (scripted separately, not in SQL).

DROP POLICY IF EXISTS "property_images_read" ON storage.objects;
CREATE POLICY "property_images_read"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'property-images'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = get_user_company_id(auth.uid())::text
  );

DROP POLICY IF EXISTS "property_images_insert" ON storage.objects;
CREATE POLICY "property_images_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-images'
    AND (storage.foldername(name))[1] = get_user_company_id(auth.uid())::text
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );

DROP POLICY IF EXISTS "property_images_delete" ON storage.objects;
CREATE POLICY "property_images_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-images'
    AND (storage.foldername(name))[1] = get_user_company_id(auth.uid())::text
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );

DROP POLICY IF EXISTS "property_videos_read" ON storage.objects;
CREATE POLICY "property_videos_read"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'property-videos'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = get_user_company_id(auth.uid())::text
  );

DROP POLICY IF EXISTS "property_videos_insert" ON storage.objects;
CREATE POLICY "property_videos_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-videos'
    AND (storage.foldername(name))[1] = get_user_company_id(auth.uid())::text
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );

DROP POLICY IF EXISTS "property_videos_delete" ON storage.objects;
CREATE POLICY "property_videos_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-videos'
    AND (storage.foldername(name))[1] = get_user_company_id(auth.uid())::text
    AND get_user_role(auth.uid()) IN ('administrator', 'sales_manager')
  );
