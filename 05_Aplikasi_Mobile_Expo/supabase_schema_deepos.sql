-- ============================================================================
-- DeePOS Kasir Warung & Resto - Complete Supabase PostgreSQL Schema + RLS + RPC
-- Kelompok 6 ByteStorm (TI 23 A2)
-- Jalankan SELURUH skrip ini sekali di Supabase SQL Editor -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. STORES
CREATE TABLE IF NOT EXISTS public.stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  store_code text UNIQUE NOT NULL,
  name text NOT NULL,
  tagline text DEFAULT 'Kasir Warung & Resto Modern',
  address text DEFAULT '',
  phone text DEFAULT '',
  tax_rate numeric DEFAULT 10,
  accent_color text DEFAULT '#10b981',
  logo_initials text DEFAULT 'DP',
  qris_nmid text DEFAULT 'ID1020304050',
  order_counter integer DEFAULT 205,
  created_at timestamptz DEFAULT now()
);

-- 2. STAFF MEMBERS (3 Roles: owner, cashier, kitchen)
CREATE TABLE IF NOT EXISTS public.staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  auth_user_id uuid,
  email text,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'cashier', 'kitchen')),
  pin_code text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 3. CATEGORIES
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

-- 4. DINING TABLES
CREATE TABLE IF NOT EXISTS public.dining_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_takeaway boolean DEFAULT false,
  sort_order integer DEFAULT 1,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 5. INGREDIENTS (BAHAN BAKU)
CREATE TABLE IF NOT EXISTS public.ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  unit text NOT NULL DEFAULT 'g',
  stock numeric NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0,
  min_stock numeric NOT NULL DEFAULT 200,
  created_at timestamptz DEFAULT now()
);

-- 6. PRODUCTS (MENU WARUNG & RESTO)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  category_name text NOT NULL DEFAULT 'Makanan',
  name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  description text DEFAULT '',
  image_url text,
  is_available boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 7. RECIPE ITEMS (BILL OF MATERIALS / HPP)
CREATE TABLE IF NOT EXISTS public.recipe_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  qty numeric NOT NULL DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  UNIQUE (product_id, ingredient_id)
);

-- 8. SHIFTS (BUKA/TUTUP SHIFT KASIR & Z-REPORT)
CREATE TABLE IF NOT EXISTS public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shift_number integer NOT NULL DEFAULT 1,
  cashier_staff_id uuid REFERENCES public.staff_members(id) ON DELETE SET NULL,
  cashier_name text NOT NULL,
  is_open boolean NOT NULL DEFAULT true,
  initial_cash numeric NOT NULL DEFAULT 0,
  cash_sales numeric NOT NULL DEFAULT 0,
  qris_sales numeric NOT NULL DEFAULT 0,
  cash_expenses numeric NOT NULL DEFAULT 0,
  expected_cash numeric DEFAULT 0,
  actual_cash numeric DEFAULT 0,
  variance numeric DEFAULT 0,
  status_text text DEFAULT '',
  report_code text,
  supervisor_name text,
  opened_at timestamptz DEFAULT now(),
  closed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- 9. CASH EXPENSES (KAS KELUAR OPERASIONAL)
CREATE TABLE IF NOT EXISTS public.cash_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shift_id uuid NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  reason text NOT NULL,
  created_by text,
  created_at timestamptz DEFAULT now()
);

-- 10. ORDERS (POS, OPEN BILL, PIUTANG, & KDS ANTREAN DAPUR)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shift_id uuid REFERENCES public.shifts(id) ON DELETE SET NULL,
  order_code text NOT NULL,
  table_name text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric NOT NULL DEFAULT 0,
  tax numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'cash',
  amount_paid numeric NOT NULL DEFAULT 0,
  change_amount numeric NOT NULL DEFAULT 0,
  cashier_name text NOT NULL DEFAULT 'Kasir',
  kds_status text NOT NULL DEFAULT 'waiting',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 11. AUDIT LOGS (PIN SECURITY, LOCKOUT, KAS MASUK, PIUTANG)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  action text NOT NULL,
  requester_name text NOT NULL,
  authorizer_name text NOT NULL,
  reason text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- ============================================================================
-- HELPER FUNCTION FOR RLS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_store_member(p_store_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = p_store_id AND s.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.staff_members sm
    WHERE sm.store_id = p_store_id
      AND sm.auth_user_id = auth.uid()
      AND sm.is_active = true
  );
$$;

-- ============================================================================
-- ENABLE RLS & POLICIES
-- ============================================================================
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dining_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stores_member_all" ON public.stores;
CREATE POLICY "stores_member_all" ON public.stores
  FOR ALL USING (public.is_store_member(id)) WITH CHECK (owner_id = auth.uid() OR public.is_store_member(id));

DROP POLICY IF EXISTS "staff_member_all" ON public.staff_members;
CREATE POLICY "staff_member_all" ON public.staff_members
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "categories_member_all" ON public.categories;
CREATE POLICY "categories_member_all" ON public.categories
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "tables_member_all" ON public.dining_tables;
CREATE POLICY "tables_member_all" ON public.dining_tables
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "ingredients_member_all" ON public.ingredients;
CREATE POLICY "ingredients_member_all" ON public.ingredients
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "products_member_all" ON public.products;
CREATE POLICY "products_member_all" ON public.products
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "recipe_items_member_all" ON public.recipe_items;
CREATE POLICY "recipe_items_member_all" ON public.recipe_items
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "shifts_member_all" ON public.shifts;
CREATE POLICY "shifts_member_all" ON public.shifts
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "cash_expenses_member_all" ON public.cash_expenses;
CREATE POLICY "cash_expenses_member_all" ON public.cash_expenses
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "orders_member_all" ON public.orders;
CREATE POLICY "orders_member_all" ON public.orders
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

DROP POLICY IF EXISTS "audit_logs_member_all" ON public.audit_logs;
CREATE POLICY "audit_logs_member_all" ON public.audit_logs
  FOR ALL USING (public.is_store_member(store_id)) WITH CHECK (public.is_store_member(store_id));

-- ============================================================================
-- RPC 1: BOOTSTRAP STORE WITH DEMO SEED (HPP, MENU, BAHAN, MEJA, 3 ROLE, SHIFT)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.bootstrap_store_with_seed(
  p_store_name text,
  p_owner_name text,
  p_owner_pin text DEFAULT '1234',
  p_seed_demo boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_store_id uuid;
  v_code text;
  v_owner_staff_id uuid;
  v_cashier_staff_id uuid;
  v_cat_makanan uuid;
  v_cat_minuman uuid;
  -- Ingredients
  v_ayam uuid; v_tepung uuid; v_cabai uuid; v_minyak uuid; v_bawang uuid; v_dus uuid;
  v_kopi uuid; v_susu uuid; v_aren uuid; v_cup uuid; v_beras uuid; v_sapi uuid;
  v_telur uuid; v_teh uuid; v_gula uuid; v_jeruk uuid;
  -- Products
  v_p1 uuid; v_p2 uuid; v_p3 uuid; v_p4 uuid; v_p5 uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan login terlebih dahulu.';
  END IF;

  v_code := 'DP' || upper(substr(md5(random()::text), 1, 4));

  INSERT INTO public.stores (owner_id, store_code, name, tagline, address, phone, logo_initials)
  VALUES (
    v_uid,
    v_code,
    COALESCE(NULLIF(trim(p_store_name), ''), 'DeePOS Warung & Resto'),
    'Kasir Warung & Resto Modern',
    'Jl. Nusantara No. 6, Kota Kuliner',
    '0812-3456-7890',
    'DP'
  )
  RETURNING id INTO v_store_id;

  -- Owner Staff
  INSERT INTO public.staff_members (store_id, auth_user_id, full_name, role, pin_code, is_active)
  VALUES (v_store_id, v_uid, COALESCE(NULLIF(trim(p_owner_name), ''), 'Owner'), 'owner', COALESCE(NULLIF(trim(p_owner_pin), ''), '1234'), true)
  RETURNING id INTO v_owner_staff_id;

  -- Default Categories & Tables
  INSERT INTO public.categories (store_id, name, sort_order) VALUES (v_store_id, 'Makanan', 1) RETURNING id INTO v_cat_makanan;
  INSERT INTO public.categories (store_id, name, sort_order) VALUES (v_store_id, 'Minuman', 2) RETURNING id INTO v_cat_minuman;

  INSERT INTO public.dining_tables (store_id, name, is_takeaway, sort_order) VALUES
    (v_store_id, 'Meja 01', false, 1),
    (v_store_id, 'Meja 02', false, 2),
    (v_store_id, 'Meja 03', false, 3),
    (v_store_id, 'Meja 04', false, 4),
    (v_store_id, 'Meja 05', false, 5),
    (v_store_id, 'Takeaway', true, 6);

  IF p_seed_demo THEN
    -- Default Kasir & Dapur Staff slots
    INSERT INTO public.staff_members (store_id, full_name, role, pin_code, is_active)
    VALUES (v_store_id, 'Siti Nurhaliza', 'cashier', '1111', true)
    RETURNING id INTO v_cashier_staff_id;

    INSERT INTO public.staff_members (store_id, full_name, role, pin_code, is_active)
    VALUES (v_store_id, 'Chef Agus', 'kitchen', '2222', true);

    -- 16 Bahan Baku
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Daging Ayam Fillet', 'g', 2500, 45, 300) RETURNING id INTO v_ayam;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Tepung Crispy Bumbu', 'g', 3000, 25, 300) RETURNING id INTO v_tepung;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Cabai Rawit Merah', 'g', 1200, 60, 200) RETURNING id INTO v_cabai;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Minyak Goreng Sawit', 'ml', 4000, 18, 500) RETURNING id INTO v_minyak;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Bawang & Bumbu Racik', 'g', 1500, 30, 200) RETURNING id INTO v_bawang;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Kemasan Dus / Kotak Nasi', 'pcs', 120, 750, 25) RETURNING id INTO v_dus;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Biji Kopi House Blend', 'g', 1800, 150, 200) RETURNING id INTO v_kopi;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Susu UHT Segar', 'ml', 5000, 20, 500) RETURNING id INTO v_susu;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Sirup Gula Aren Asli', 'ml', 2000, 50, 250) RETURNING id INTO v_aren;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Cup 16oz + Tutup Seal', 'pcs', 200, 1100, 30) RETURNING id INTO v_cup;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Nasi Putih Pulen', 'g', 5000, 15, 600) RETURNING id INTO v_beras;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Daging Sapi Slice', 'g', 2000, 110, 250) RETURNING id INTO v_sapi;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Telur Ayam Negeri', 'pcs', 150, 2000, 20) RETURNING id INTO v_telur;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Daun Teh Melati Wangi', 'g', 1500, 40, 150) RETURNING id INTO v_teh;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Gula Pasir Murni', 'g', 4000, 18, 400) RETURNING id INTO v_gula;
    INSERT INTO public.ingredients (store_id, name, unit, stock, cost, min_stock) VALUES (v_store_id, 'Buah Jeruk Peras Segar', 'g', 3000, 25, 300) RETURNING id INTO v_jeruk;

    -- 5 Menu Utama Warung & Resto
    INSERT INTO public.products (store_id, category_id, category_name, name, price, description, image_url)
    VALUES (v_store_id, v_cat_makanan, 'Makanan', 'Ayam Geprek Sambal Bawang', 22000, 'Ayam krispi gurih dengan ulekan cabai rawit pedas segar.', 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80')
    RETURNING id INTO v_p1;

    INSERT INTO public.products (store_id, category_id, category_name, name, price, description, image_url)
    VALUES (v_store_id, v_cat_makanan, 'Makanan', 'Nasi Goreng Spesial Sapi', 25000, 'Nasi goreng harum rempah dengan irisan daging sapi empuk & telur.', 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=600&q=80')
    RETURNING id INTO v_p2;

    INSERT INTO public.products (store_id, category_id, category_name, name, price, description, image_url)
    VALUES (v_store_id, v_cat_minuman, 'Minuman', 'Es Kopi Susu Gula Aren', 18000, 'Espresso house blend dengan susu murni dan sirup aren organik.', 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=600&q=80')
    RETURNING id INTO v_p3;

    INSERT INTO public.products (store_id, category_id, category_name, name, price, description, image_url)
    VALUES (v_store_id, v_cat_minuman, 'Minuman', 'Es Teh Manis Jumbo', 6000, 'Seduhan daun teh melati wangi dingin ukuran jumbo.', 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80')
    RETURNING id INTO v_p4;

    INSERT INTO public.products (store_id, category_id, category_name, name, price, description, image_url)
    VALUES (v_store_id, v_cat_minuman, 'Minuman', 'Jeruk Panas Murni', 8000, 'Perasan jeruk segar asli disajikan hangat.', 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=600&q=80')
    RETURNING id INTO v_p5;

    -- Komposisi Resep HPP (BOM)
    INSERT INTO public.recipe_items (store_id, product_id, ingredient_id, qty) VALUES
      (v_store_id, v_p1, v_ayam, 150), (v_store_id, v_p1, v_tepung, 40), (v_store_id, v_p1, v_cabai, 25),
      (v_store_id, v_p1, v_minyak, 30), (v_store_id, v_p1, v_bawang, 15), (v_store_id, v_p1, v_dus, 1),
      (v_store_id, v_p2, v_beras, 220), (v_store_id, v_p2, v_sapi, 50), (v_store_id, v_p2, v_telur, 1),
      (v_store_id, v_p2, v_minyak, 20), (v_store_id, v_p2, v_bawang, 20), (v_store_id, v_p2, v_dus, 1),
      (v_store_id, v_p3, v_kopi, 18), (v_store_id, v_p3, v_susu, 120), (v_store_id, v_p3, v_aren, 25), (v_store_id, v_p3, v_cup, 1),
      (v_store_id, v_p4, v_teh, 12), (v_store_id, v_p4, v_gula, 30), (v_store_id, v_p4, v_cup, 1),
      (v_store_id, v_p5, v_jeruk, 100), (v_store_id, v_p5, v_gula, 25), (v_store_id, v_p5, v_cup, 1);

    -- Shift 1 Aktif
    INSERT INTO public.shifts (store_id, shift_number, cashier_staff_id, cashier_name, is_open, initial_cash)
    VALUES (v_store_id, 1, v_cashier_staff_id, 'Siti Nurhaliza', true, 200000);
  END IF;

  RETURN v_store_id;
END;
$$;

-- ============================================================================
-- RPC 2: CLAIM STAFF MEMBERSHIP (GABUNG STAF PAKAI KODE TOKO + PIN 4 DIGIT)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.claim_staff_membership(
  p_store_code text,
  p_pin_code text
)
RETURNS TABLE (store_id uuid, staff_id uuid, role text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_store_id uuid;
  v_staff public.staff_members%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: silakan login terlebih dahulu.';
  END IF;

  SELECT s.id INTO v_store_id
  FROM public.stores s
  WHERE upper(s.store_code) = upper(trim(p_store_code))
  LIMIT 1;

  IF v_store_id IS NULL THEN
    RAISE EXCEPTION 'Kode Toko "%" tidak ditemukan.', p_store_code;
  END IF;

  SELECT * INTO v_staff
  FROM public.staff_members sm
  WHERE sm.store_id = v_store_id
    AND sm.pin_code = trim(p_pin_code)
    AND sm.is_active = true
  LIMIT 1;

  IF v_staff.id IS NULL THEN
    RAISE EXCEPTION 'PIN Staf tidak valid untuk Kode Toko ini.';
  END IF;

  UPDATE public.staff_members
  SET auth_user_id = v_uid
  WHERE id = v_staff.id;

  RETURN QUERY SELECT v_store_id, v_staff.id, v_staff.role;
END;
$$;

-- ============================================================================
-- RPC 3: VERIFY PIN & LOG TO AUDIT TRAIL
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verify_pin_and_log(
  p_store_id uuid,
  p_pin text,
  p_action text,
  p_requester_name text,
  p_require_owner boolean DEFAULT true
)
RETURNS TABLE (valid boolean, full_name text, role text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_staff public.staff_members%ROWTYPE;
BEGIN
  SELECT * INTO v_staff
  FROM public.staff_members sm
  WHERE sm.store_id = p_store_id
    AND sm.pin_code = trim(p_pin)
    AND sm.is_active = true
    AND (NOT p_require_owner OR sm.role = 'owner')
  LIMIT 1;

  IF v_staff.id IS NOT NULL THEN
    INSERT INTO public.audit_logs (store_id, action, requester_name, authorizer_name, reason)
    VALUES (
      p_store_id,
      p_action,
      COALESCE(NULLIF(trim(p_requester_name), ''), 'Kasir'),
      v_staff.full_name || ' (' || upper(v_staff.role) || ')',
      'Verifikasi PIN Sukses'
    );

    RETURN QUERY SELECT true, v_staff.full_name, v_staff.role;
  ELSE
    RETURN QUERY SELECT false, ''::text, ''::text;
  END IF;
END;
$$;

-- ============================================================================
-- RPC 4: COMPLETE POS ORDER ATOMICALLY (ORDER + DEDUCT STOCK + SHIFT SALES)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.complete_pos_order(
  p_store_id uuid,
  p_shift_id uuid,
  p_table_name text,
  p_items jsonb,
  p_subtotal numeric,
  p_tax numeric,
  p_total numeric,
  p_payment_method text,
  p_amount_paid numeric,
  p_change_amount numeric,
  p_cashier_name text
)
RETURNS TABLE (order_id uuid, order_code text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_counter integer;
  v_code text;
  v_order_id uuid;
  v_item jsonb;
  v_prod_id uuid;
  v_qty numeric;
  v_rec RECORD;
BEGIN
  UPDATE public.stores
  SET order_counter = COALESCE(order_counter, 205) + 1
  WHERE id = p_store_id
  RETURNING order_counter INTO v_counter;

  v_code := '#ORD-' || COALESCE(v_counter, 205)::text;

  INSERT INTO public.orders (
    store_id, shift_id, order_code, table_name, items,
    subtotal, tax, total, payment_method, amount_paid, change_amount,
    cashier_name, kds_status
  )
  VALUES (
    p_store_id, p_shift_id, v_code, p_table_name, p_items,
    p_subtotal, p_tax, p_total, p_payment_method, p_amount_paid, p_change_amount,
    p_cashier_name, 'waiting'
  )
  RETURNING id INTO v_order_id;

  -- Potong stok bahan baku otomatis sesuai resep (BOM)
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    BEGIN
      v_prod_id := (v_item->>'id')::uuid;
    EXCEPTION WHEN others THEN
      v_prod_id := NULL;
    END;
    v_qty := COALESCE((v_item->>'qty')::numeric, 1);

    IF v_prod_id IS NOT NULL THEN
      FOR v_rec IN
        SELECT ri.ingredient_id, ri.qty
        FROM public.recipe_items ri
        WHERE ri.store_id = p_store_id AND ri.product_id = v_prod_id
      LOOP
        UPDATE public.ingredients
        SET stock = GREATEST(0, stock - (v_rec.qty * v_qty))
        WHERE id = v_rec.ingredient_id AND store_id = p_store_id;
      END LOOP;
    END IF;
  END LOOP;

  -- Update rekap penjualan shift
  IF p_shift_id IS NOT NULL THEN
    IF p_payment_method = 'cash' THEN
      UPDATE public.shifts
      SET cash_sales = COALESCE(cash_sales, 0) + p_total
      WHERE id = p_shift_id AND store_id = p_store_id;
    ELSE
      UPDATE public.shifts
      SET qris_sales = COALESCE(qris_sales, 0) + p_total
      WHERE id = p_shift_id AND store_id = p_store_id;
    END IF;
  END IF;

  RETURN QUERY SELECT v_order_id, v_code;
END;
$$;

-- ============================================================================
-- RPC 5: DELETE OWN ACCOUNT (GOOGLE PLAY IN-APP ACCOUNT DELETION COMPLIANCE)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sesi login tidak ditemukan';
  END IF;

  -- Jika user adalah pemilik warung, hapus toko beserta data turunannya (cascade)
  DELETE FROM public.stores WHERE owner_id = v_uid;

  -- Hapus keanggotaan staf milik user ini di toko lain (jika ada)
  DELETE FROM public.staff_members WHERE auth_user_id = v_uid;

  -- Hapus akun autentikasi permanen dari auth.users
  DELETE FROM auth.users WHERE id = v_uid;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;

-- ============================================================================
-- ENABLE REALTIME PUBLICATION (KDS, STOK, SHIFT, AUDIT LOGS)
-- ============================================================================
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.orders; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.ingredients; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.products; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.shifts; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.stores; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;
