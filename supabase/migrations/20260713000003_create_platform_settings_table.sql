-- ─── Multi-tenant SaaS conversion, step 3: platform_settings table ──────────
-- Singleton row holding the payment/contact info shown to a locked-out
-- company on /billing-locked. Editable by the super-admin via /admin/settings.

CREATE TABLE public.platform_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  bank_name TEXT,
  bank_account_name TEXT,
  bank_account_number TEXT,
  support_email TEXT,
  support_phone TEXT,
  price_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES public.users(id)
);

INSERT INTO public.platform_settings (id) VALUES (1);
