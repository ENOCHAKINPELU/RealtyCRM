-- RealtyCRM Seed Data
-- Run this AFTER schema.sql to populate demo data

-- ─── NOTE ─────────────────────────────────────────────────────────────────────
-- Users must first sign up via Supabase Auth (or be invited via the app).
-- Then update their role here if needed:
--
-- UPDATE public.users SET role = 'administrator' WHERE email = 'admin@yourcompany.com';
-- UPDATE public.users SET role = 'sales_manager' WHERE email = 'manager@yourcompany.com';
--
-- ─── SAMPLE PROPERTIES ────────────────────────────────────────────────────────

INSERT INTO public.properties (property_id, name, type, location, price, description, status) VALUES
  ('PROP-0001', 'Sunrise Estate — Block A, Unit 3', 'apartment', 'Lekki Phase 1, Lagos', 45000000, '3-bedroom luxury apartment with ocean view and modern finishes.', 'available'),
  ('PROP-0002', 'Greenview Duplex — Plot 14', 'duplex', 'Ikeja GRA, Lagos', 85000000, '4-bedroom fully detached duplex with BQ, swimming pool, and 24hr security.', 'available'),
  ('PROP-0003', 'Prime Land — Victoria Island Corner', 'land', 'Victoria Island, Lagos', 120000000, '600sqm commercial plot on main street with C-of-O.', 'available'),
  ('PROP-0004', 'Harmony Court — Block B', 'apartment', 'Ajah, Lagos', 28000000, '2-bedroom serviced apartment in a gated estate with gym and pool.', 'reserved'),
  ('PROP-0005', 'Executive Park — Suite 201', 'commercial', 'Ikoyi, Lagos', 200000000, 'Premium office space, 450sqm, fully fitted with generator and parking.', 'available');
