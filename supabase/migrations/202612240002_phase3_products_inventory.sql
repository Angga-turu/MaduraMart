
-- =====================================================
-- MADURAMART PHASE 3
-- PRODUCT, CATEGORY & INVENTORY MANAGEMENT
-- =====================================================

BEGIN;

-- 1. TABLE CATEGORIES
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL
        CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (store_id, name),
    UNIQUE (id, store_id)
);

-- 2. TABLE PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    category_id UUID,

    name TEXT NOT NULL
        CHECK (char_length(trim(name)) BETWEEN 1 AND 160),

    sku TEXT NOT NULL
        CHECK (char_length(trim(sku)) BETWEEN 1 AND 64),

    barcode TEXT,
    unit TEXT NOT NULL DEFAULT 'pcs',

    cost_price NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (cost_price >= 0),

    selling_price NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (selling_price >= 0),

    stock_quantity NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (stock_quantity >= 0),

    min_stock NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (min_stock >= 0),

    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (store_id, sku),
    UNIQUE (id, store_id),

    CONSTRAINT products_category_same_store
        FOREIGN KEY (category_id, store_id)
        REFERENCES public.categories(id, store_id)
        ON DELETE SET NULL (category_id)
);

-- 3. UNIQUE BARCODE PER STORE
CREATE UNIQUE INDEX IF NOT EXISTS products_store_barcode_unique
ON public.products (store_id, barcode)
WHERE barcode IS NOT NULL AND trim(barcode) <> '';

-- 4. TABLE STOCK MOVEMENTS
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,

    movement_type TEXT NOT NULL
        CHECK (movement_type IN ('in', 'out', 'adjustment')),

    quantity_change NUMERIC(14,3) NOT NULL
        CHECK (quantity_change <> 0),

    stock_before NUMERIC(14,3) NOT NULL
        CHECK (stock_before >= 0),

    stock_after NUMERIC(14,3) NOT NULL
        CHECK (stock_after >= 0),

    note TEXT,

    performed_by UUID NOT NULL DEFAULT auth.uid()
        REFERENCES auth.users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT stock_product_same_store
        FOREIGN KEY (product_id, store_id)
        REFERENCES public.products(id, store_id)
        ON DELETE RESTRICT
);

-- 5. INDEXES
CREATE INDEX IF NOT EXISTS products_store_name_idx
ON public.products(store_id, name);

CREATE INDEX IF NOT EXISTS stock_movements_store_created_idx
ON public.stock_movements(store_id, created_at DESC);

-- 6. UPDATED AT FUNCTION
CREATE OR REPLACE FUNCTION public.set_product_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_updated_at ON public.products;

CREATE TRIGGER products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.set_product_updated_at();

-- 7. STOCK ADJUSTMENT FUNCTION
CREATE OR REPLACE FUNCTION public.adjust_product_stock(
    p_product_id UUID,
    p_quantity_change NUMERIC,
    p_note TEXT DEFAULT NULL
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user UUID := auth.uid();
    v_store UUID;
    v_role TEXT;
    v_before NUMERIC(14,3);
    v_after NUMERIC(14,3);
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Anda harus login.';
    END IF;

    IF p_quantity_change IS NULL OR p_quantity_change = 0 THEN
        RAISE EXCEPTION 'Jumlah perubahan stok tidak boleh nol.';
    END IF;

    SELECT store_id, stock_quantity
    INTO v_store, v_before
    FROM public.products
    WHERE id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Produk tidak ditemukan.';
    END IF;

    SELECT role
    INTO v_role
    FROM public.store_members
    WHERE store_id = v_store
      AND user_id = v_user;

    IF COALESCE(v_role, '') NOT IN ('owner', 'admin', 'supervisor') THEN
        RAISE EXCEPTION 'Anda tidak memiliki izin mengubah stok.';
    END IF;

    v_after := v_before + p_quantity_change;

    IF v_after < 0 THEN
        RAISE EXCEPTION 'Stok tidak boleh menjadi negatif.';
    END IF;

    UPDATE public.products
    SET stock_quantity = v_after
    WHERE id = p_product_id;

    INSERT INTO public.stock_movements (
        store_id,
        product_id,
        movement_type,
        quantity_change,
        stock_before,
        stock_after,
        note,
        performed_by
    )
    VALUES (
        v_store,
        p_product_id,
        CASE
            WHEN p_quantity_change > 0 THEN 'in'
            ELSE 'out'
        END,
        p_quantity_change,
        v_before,
        v_after,
        NULLIF(trim(COALESCE(p_note, '')), ''),
        v_user
    );

    RETURN v_after;
END;
$$;

-- 8. ENABLE RLS
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- 9. CATEGORY POLICIES
DROP POLICY IF EXISTS categories_read_members ON public.categories;
CREATE POLICY categories_read_members
ON public.categories
FOR SELECT TO authenticated
USING (public.is_store_member(store_id));

DROP POLICY IF EXISTS categories_write_managers ON public.categories;
CREATE POLICY categories_write_managers
ON public.categories
FOR ALL TO authenticated
USING (public.is_store_manager(store_id))
WITH CHECK (public.is_store_manager(store_id));

-- 10. PRODUCT POLICIES
DROP POLICY IF EXISTS products_read_members ON public.products;
CREATE POLICY products_read_members
ON public.products
FOR SELECT TO authenticated
USING (public.is_store_member(store_id));

DROP POLICY IF EXISTS products_insert_managers ON public.products;
CREATE POLICY products_insert_managers
ON public.products
FOR INSERT TO authenticated
WITH CHECK (public.is_store_manager(store_id));

DROP POLICY IF EXISTS products_update_managers ON public.products;
CREATE POLICY products_update_managers
ON public.products
FOR UPDATE TO authenticated
USING (public.is_store_manager(store_id))
WITH CHECK (public.is_store_manager(store_id));

DROP POLICY IF EXISTS products_delete_managers ON public.products;
CREATE POLICY products_delete_managers
ON public.products
FOR DELETE TO authenticated
USING (public.is_store_manager(store_id));

-- 11. STOCK POLICIES
DROP POLICY IF EXISTS stock_read_members ON public.stock_movements;
CREATE POLICY stock_read_members
ON public.stock_movements
FOR SELECT TO authenticated
USING (public.is_store_member(store_id));

-- 12. PERMISSIONS
REVOKE ALL ON public.categories,
              public.products,
              public.stock_movements
FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.categories TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.products TO authenticated;

GRANT SELECT
ON public.stock_movements TO authenticated;

REVOKE EXECUTE ON FUNCTION
public.adjust_product_stock(UUID, NUMERIC, TEXT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
public.adjust_product_stock(UUID, NUMERIC, TEXT)
TO authenticated;

COMMIT;

-- =====================================================
-- END MADURAMART PHASE 3
-- =====================================================
