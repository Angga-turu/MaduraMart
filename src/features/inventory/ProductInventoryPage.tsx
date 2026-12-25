
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Package,
  AlertTriangle,
  X,
  Tags,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { formatMoney, type CurrencyCode } from "../../lib/currency";
import { StockMovementHistory } from "./StockMovementHistory";

type Category = {
  id: string;
  name: string;
};

type Product = {
  id: string;
  store_id: string;
  category_id: string | null;
  name: string;
  sku: string;
  barcode: string | null;
  unit: string;
  cost_price: number;
  selling_price: number;
  stock_quantity: number;
  min_stock: number;
  is_active: boolean;
};

type ProductForm = {
  name: string;
  sku: string;
  barcode: string;
  category_id: string;
  unit: string;
  cost_price: string;
  selling_price: string;
  stock_quantity: string;
  min_stock: string;
};

const emptyForm: ProductForm = {
  name: "",
  sku: "",
  barcode: "",
  category_id: "",
  unit: "pcs",
  cost_price: "0",
  selling_price: "",
  stock_quantity: "0",
  min_stock: "0",
};

export function ProductInventoryPage({
  currency,
}: {
  currency: CurrencyCode;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [storeId, setStoreId] = useState("");

  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    if (!supabase) {
      setError("Koneksi Supabase belum tersedia.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;
      if (!userData.user) throw new Error("Silakan login kembali.");

      const { data: membership, error: memberError } = await supabase
        .from("store_members")
        .select("store_id")
        .eq("user_id", userData.user.id)
        .limit(1)
        .maybeSingle();

      if (memberError) throw memberError;
      if (!membership) throw new Error("Toko tidak ditemukan.");

      setStoreId(membership.store_id);

      const [productResult, categoryResult] = await Promise.all([
        supabase
          .from("products")
          .select(
            "id,store_id,category_id,name,sku,barcode,unit,cost_price,selling_price,stock_quantity,min_stock,is_active",
          )
          .eq("store_id", membership.store_id)
          .order("name"),

        supabase
          .from("categories")
          .select("id,name")
          .eq("store_id", membership.store_id)
          .order("name"),
      ]);

      if (productResult.error) throw productResult.error;
      if (categoryResult.error) throw categoryResult.error;

      setProducts((productResult.data || []) as Product[]);
      setCategories(categoryResult.data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data produk.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  // ==========================================
  // FORM PRODUK
  // ==========================================

  function updateForm<K extends keyof ProductForm>(
    key: K,
    value: ProductForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(product: Product) {
    setEditingId(product.id);

    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode || "",
      category_id: product.category_id || "",
      unit: product.unit,
      cost_price: String(product.cost_price),
      selling_price: String(product.selling_price),
      stock_quantity: String(product.stock_quantity),
      min_stock: String(product.min_stock),
    });

    setError("");
    setMessage("");
    setShowForm(true);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !storeId) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const cost = Number(form.cost_price);
      const selling = Number(form.selling_price);
      const minimum = Number(form.min_stock);
      const quantity = Number(form.stock_quantity);

      if (
        !form.name.trim() ||
        !form.sku.trim() ||
        !Number.isFinite(cost) ||
        !Number.isFinite(selling) ||
        !Number.isFinite(minimum) ||
        !Number.isFinite(quantity) ||
        cost < 0 ||
        selling < 0 ||
        minimum < 0 ||
        quantity < 0
      ) {
        throw new Error("Periksa kembali informasi produk, harga, dan stok.");
      }

      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        barcode: form.barcode.trim() || null,
        category_id: form.category_id || null,
        unit: form.unit.trim() || "pcs",
        cost_price: cost,
        selling_price: selling,
        min_stock: minimum,
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingId)
          .eq("store_id", storeId);

        if (updateError) throw updateError;

        const original = products.find((item) => item.id === editingId);

        const difference =
          quantity - Number(original?.stock_quantity || 0);

        if (difference !== 0) {
          const { error: stockError } = await supabase.rpc(
            "adjust_product_stock",
            {
              p_product_id: editingId,
              p_quantity_change: difference,
              p_note: "Penyesuaian stok melalui edit produk",
            },
          );

          if (stockError) {
            throw new Error(
              "Informasi produk tersimpan, tetapi perubahan stok gagal: " +
                stockError.message,
            );
          }
        }

        setMessage("Produk berhasil diperbarui.");
      } else {
        const { data: newProduct, error: insertError } = await supabase
          .from("products")
          .insert({
            ...payload,
            store_id: storeId,
            stock_quantity: 0,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;

        if (quantity > 0) {
          const { error: stockError } = await supabase.rpc(
            "adjust_product_stock",
            {
              p_product_id: newProduct.id,
              p_quantity_change: quantity,
              p_note: "Stok awal produk",
            },
          );

          if (stockError) {
            throw new Error(
              "Produk tersimpan, tetapi stok awal gagal dicatat: " +
                stockError.message,
            );
          }
        }

        setMessage("Produk baru berhasil ditambahkan.");
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Produk gagal disimpan.",
      );
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // MANAJEMEN KATEGORI
  // ==========================================

  function openCategoryForm(category?: Category) {
    setEditingCategoryId(category?.id || null);
    setCategoryName(category?.name || "");
    setError("");
    setMessage("");
    setShowCategoryForm(true);
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !storeId) return;

    const name = categoryName.trim();

    if (!name) {
      setError("Nama kategori wajib diisi.");
      return;
    }

    if (name.length > 80) {
      setError("Nama kategori maksimal 80 karakter.");
      return;
    }

    setCategorySaving(true);
    setError("");
    setMessage("");

    try {
      if (editingCategoryId) {
        const { error: updateError } = await supabase
          .from("categories")
          .update({ name })
          .eq("id", editingCategoryId)
          .eq("store_id", storeId);

        if (updateError) throw updateError;

        setMessage("Kategori berhasil diperbarui.");
      } else {
        const { error: insertError } = await supabase
          .from("categories")
          .insert({
            store_id: storeId,
            name,
          });

        if (insertError) throw insertError;

        setMessage("Kategori baru berhasil ditambahkan.");
      }

      setShowCategoryForm(false);
      setCategoryName("");
      setEditingCategoryId(null);

      await loadData();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Kategori gagal disimpan.";

      setError(
        errorMessage.toLowerCase().includes("duplicate") ||
          errorMessage.toLowerCase().includes("unique")
          ? "Nama kategori tersebut sudah digunakan."
          : errorMessage,
      );
    } finally {
      setCategorySaving(false);
    }
  }

  async function deleteCategory(category: Category) {
    if (!supabase || !storeId) return;

    const confirmed = window.confirm(
      `Hapus kategori "${category.name}"? Produk yang menggunakan kategori ini tetap tersimpan, tetapi kategorinya akan dikosongkan.`,
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("categories")
      .delete()
      .eq("id", category.id)
      .eq("store_id", storeId);

    if (deleteError) {
      setError(
        "Kategori gagal dihapus. Periksa hak akses akun atau koneksi database. " +
          deleteError.message,
      );
      return;
    }

    setMessage("Kategori berhasil dihapus.");
    await loadData();
  }

  // ==========================================
  // STOK PRODUK
  // ==========================================

  async function changeStock(product: Product, direction: 1 | -1) {
    if (!supabase) return;

    const raw = window.prompt(
      `Masukkan jumlah stok ${
        direction === 1 ? "masuk" : "keluar"
      } untuk ${product.name}:`,
    );

    if (raw === null) return;

    const quantity = Number(raw);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Jumlah stok harus lebih dari nol.");
      return;
    }

    setError("");
    setMessage("");

    const { error: stockError } = await supabase.rpc(
      "adjust_product_stock",
      {
        p_product_id: product.id,
        p_quantity_change: quantity * direction,
        p_note: direction === 1 ? "Stok masuk" : "Stok keluar",
      },
    );

    if (stockError) {
      setError(stockError.message);
      return;
    }

    setMessage("Stok berhasil diperbarui.");
    await loadData();
  }

  // ==========================================
  // AKTIF / NONAKTIF PRODUK
  // ==========================================

  async function toggleActive(product: Product) {
    if (!supabase) return;

    const action = product.is_active ? "menonaktifkan" : "mengaktifkan";

    if (!window.confirm(`Yakin ingin ${action} produk ${product.name}?`)) {
      return;
    }

    const { error: updateError } = await supabase
      .from("products")
      .update({ is_active: !product.is_active })
      .eq("id", product.id)
      .eq("store_id", storeId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage(
      `Produk berhasil ${
        product.is_active ? "dinonaktifkan" : "diaktifkan"
      }.`,
    );

    await loadData();
  }

  // ==========================================
  // HAPUS PRODUK
  // ==========================================

  async function deleteProduct(product: Product) {
    if (!supabase) return;

    if (
      !window.confirm(
        `Hapus produk "${product.name}"? Produk yang sudah memiliki riwayat stok mungkin tidak dapat dihapus.`,
      )
    ) {
      return;
    }

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id)
      .eq("store_id", storeId);

    if (deleteError) {
      setError(
        "Produk tidak dapat dihapus. Jika sudah memiliki riwayat stok, nonaktifkan produk agar riwayat tetap aman. " +
          deleteError.message,
      );
      return;
    }

    setMessage("Produk berhasil dihapus.");
    await loadData();
  }

  // ==========================================
  // PENCARIAN DAN FILTER
  // ==========================================

  const visibleProducts = useMemo(() => {
    return products.filter((product) => {
      const text = [
        product.name,
        product.sku,
        product.barcode || "",
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = text.includes(search.toLowerCase());

      const matchesFilter =
        filter === "all" ||
        (filter === "active" && product.is_active) ||
        (filter === "inactive" && !product.is_active) ||
        (filter === "low" &&
          product.is_active &&
          product.stock_quantity <= product.min_stock);

      return matchesSearch && matchesFilter;
    });
  }, [products, search, filter]);

  const activeCount = products.filter((item) => item.is_active).length;

  const lowStockCount = products.filter(
    (item) =>
      item.is_active && item.stock_quantity <= item.min_stock,
  ).length;

  // ==========================================
  // TAMPILAN
  // ==========================================

  return (
    <main className="inventory-page">
      <div className="inventory-heading">
        <div>
          <div className="eyebrow">INVENTARIS TOKO</div>
          <h1>Manajemen Produk</h1>
          <p className="page-subtitle">
            Kelola produk, harga, kategori, dan stok tokomu.
          </p>
        </div>

        <button
          type="button"
          className="inventory-primary"
          onClick={openAddForm}
        >
          <Plus size={17} />
          Tambah produk
        </button>
      </div>

      <section className="inventory-cards">
        <div>
          <span>Total produk</span>
          <strong>{products.length}</strong>
        </div>

        <div>
          <span>Produk aktif</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="inventory-warning-card">
          <span>Stok menipis</span>
          <strong>{lowStockCount}</strong>
        </div>
      </section>

      {error && <div className="inventory-error">{error}</div>}
      {message && <div className="inventory-message">{message}</div>}

      {/* FORM PRODUK */}

      {showForm && (
        <section className="inventory-form-panel">
          <div className="inventory-form-heading">
            <div>
              <h2>{editingId ? "Edit produk" : "Tambah produk baru"}</h2>
              <p>Isi informasi produk di bawah ini.</p>
            </div>

            <button
              className="inventory-icon-button"
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Tutup formulir"
            >
              <X size={18} />
            </button>
          </div>

          <form className="inventory-product-form" onSubmit={saveProduct}>
            <label>
              Nama produk *
              <input
                required
                maxLength={160}
                value={form.name}
                onChange={(e) => updateForm("name", e.target.value)}
                placeholder="Contoh: Beras Premium 5kg"
              />
            </label>

            <label>
              SKU / Kode produk *
              <input
                required
                maxLength={64}
                value={form.sku}
                onChange={(e) => updateForm("sku", e.target.value)}
                placeholder="Contoh: BR-001"
              />
            </label>

            <label>
              Barcode
              <input
                value={form.barcode}
                onChange={(e) => updateForm("barcode", e.target.value)}
                placeholder="Opsional"
              />
            </label>

            <label>
              Kategori
              <select
                value={form.category_id}
                onChange={(e) => updateForm("category_id", e.target.value)}
              >
                <option value="">Tanpa kategori</option>

                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Satuan
              <input
                required
                value={form.unit}
                onChange={(e) => updateForm("unit", e.target.value)}
                placeholder="pcs, kg, liter"
              />
            </label>

            <label>
              Harga modal
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.cost_price}
                onChange={(e) => updateForm("cost_price", e.target.value)}
              />
            </label>

            <label>
              Harga jual *
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.selling_price}
                onChange={(e) => updateForm("selling_price", e.target.value)}
              />
            </label>

            <label>
              Jumlah stok
              <input
                required
                type="number"
                min="0"
                step="0.001"
                value={form.stock_quantity}
                onChange={(e) => updateForm("stock_quantity", e.target.value)}
              />
            </label>

            <label>
              Batas minimum stok
              <input
                required
                type="number"
                min="0"
                step="0.001"
                value={form.min_stock}
                onChange={(e) => updateForm("min_stock", e.target.value)}
              />
            </label>

            <div className="inventory-form-actions">
              <button
                type="button"
                className="inventory-secondary"
                onClick={() => setShowForm(false)}
              >
                Batal
              </button>

              <button
                type="submit"
                className="inventory-primary"
                disabled={saving}
              >
                {saving
                  ? "Menyimpan..."
                  : editingId
                    ? "Simpan perubahan"
                    : "Simpan produk"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* MANAJEMEN KATEGORI */}

      <section className="category-management">
        <div className="category-management-heading">
          <div>
            <h2>
              <Tags size={19} />
              Kategori produk
            </h2>
            <p>Atur pengelompokan produk tokomu.</p>
          </div>

          <button
            type="button"
            className="inventory-primary"
            onClick={() => openCategoryForm()}
          >
            <Plus size={16} />
            Tambah kategori
          </button>
        </div>

        {showCategoryForm && (
          <form className="category-form" onSubmit={saveCategory}>
            <label>
              Nama kategori
              <input
                autoFocus
                required
                maxLength={80}
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                placeholder="Contoh: Makanan dan Minuman"
              />
            </label>

            <div className="category-form-actions">
              <button
                type="button"
                className="inventory-secondary"
                onClick={() => {
                  setShowCategoryForm(false);
                  setCategoryName("");
                  setEditingCategoryId(null);
                }}
              >
                Batal
              </button>

              <button
                type="submit"
                className="inventory-primary"
                disabled={categorySaving}
              >
                {categorySaving
                  ? "Menyimpan..."
                  : editingCategoryId
                    ? "Simpan perubahan"
                    : "Simpan kategori"}
              </button>
            </div>
          </form>
        )}

        {categories.length === 0 ? (
          <div className="category-empty">
            Belum ada kategori. Silakan tambahkan kategori produk.
          </div>
        ) : (
          <div className="category-list">
            {categories.map((category) => (
              <div className="category-item" key={category.id}>
                <div className="category-item-name">
                  <Package size={17} />
                  <strong>{category.name}</strong>
                </div>

                <div className="category-item-actions">
                  <button
                    type="button"
                    title="Edit kategori"
                    onClick={() => openCategoryForm(category)}
                  >
                    <Pencil size={15} />
                  </button>

                  <button
                    type="button"
                    className="danger"
                    title="Hapus kategori"
                    onClick={() => void deleteCategory(category)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RIWAYAT PERGERAKAN STOK */}

      <StockMovementHistory storeId={storeId} />

      {/* DAFTAR PRODUK */}

      <section className="inventory-list">
        <div className="inventory-list-heading">
          <div>
            <h2>Daftar produk</h2>
            <p>{visibleProducts.length} produk ditemukan</p>
          </div>

          <div className="inventory-search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, SKU, barcode..."
            />
          </div>
        </div>

        <div className="inventory-filters">
          {[
            ["all", "Semua"],
            ["active", "Aktif"],
            ["low", "Stok menipis"],
            ["inactive", "Nonaktif"],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={filter === value ? "selected" : ""}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="inventory-empty">Memuat data produk...</div>
        ) : visibleProducts.length === 0 ? (
          <div className="inventory-empty">
            <Package size={30} />
            <strong>Belum ada produk yang ditampilkan</strong>
            <span>Tambahkan produk atau ubah kata pencarian.</span>
          </div>
        ) : (
          <div className="inventory-table-wrap">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>PRODUK</th>
                  <th>SKU</th>
                  <th>HARGA JUAL</th>
                  <th>STOK</th>
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>

              <tbody>
                {visibleProducts.map((product) => {
                  const category = categories.find(
                    (item) => item.id === product.category_id,
                  );

                  return (
                    <tr key={product.id}>
                      <td>
                        <strong>{product.name}</strong>
                        <small>{category?.name || "Tanpa kategori"}</small>
                      </td>

                      <td>{product.sku}</td>

                      <td>
                        {formatMoney(
                          Number(product.selling_price),
                          currency,
                        )}
                      </td>

                      <td>
                        <strong>{product.stock_quantity}</strong>{" "}
                        {product.unit}

                        {product.stock_quantity <= product.min_stock &&
                          product.is_active && (
                            <small className="inventory-low-label">
                              <AlertTriangle size={12} />
                              Stok menipis
                            </small>
                          )}
                      </td>

                      <td>
                        <span
                          className={
                            product.is_active
                              ? "inventory-status active"
                              : "inventory-status inactive"
                          }
                        >
                          {product.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>

                      <td>
                        <div className="inventory-actions">
                          <button
                            type="button"
                            title="Edit produk"
                            onClick={() => openEditForm(product)}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            title="Stok masuk"
                            onClick={() => void changeStock(product, 1)}
                          >
                            + Stok
                          </button>

                          <button
                            type="button"
                            title="Stok keluar"
                            onClick={() => void changeStock(product, -1)}
                          >
                            - Stok
                          </button>

                          <button
                            type="button"
                            title={
                              product.is_active
                                ? "Nonaktifkan"
                                : "Aktifkan"
                            }
                            onClick={() => void toggleActive(product)}
                          >
                            {product.is_active ? "Nonaktifkan" : "Aktifkan"}
                          </button>

                          <button
                            type="button"
                            className="danger"
                            title="Hapus produk"
                            onClick={() => void deleteProduct(product)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
