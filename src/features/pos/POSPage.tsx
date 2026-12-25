
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  CheckCircle2,
  RefreshCw,
  Printer,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { formatMoney, type CurrencyCode } from "../../lib/currency";

type Product = {
  id: string;
  store_id: string;
  name: string;
  sku: string;
  unit: string;
  selling_price: number;
  stock_quantity: number;
};

type CartItem = Product & {
  quantity: number;
};

type CheckoutResult = {
  success: boolean;
  sale_id: string;
  receipt_number: string;
  subtotal: number;
  discount: number;
  total: number;
  amount_paid: number;
  change: number;
};

type PrintedReceipt = {
  transaction: CheckoutResult;
  items: CartItem[];
  storeName: string;
  cashierName: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  createdAt: string;
};

export function POSPage({
  currency,
}: {
  currency: CurrencyCode;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [storeId, setStoreId] = useState("");

  const [storeName, setStoreName] = useState("Toko");
  const [cashierName, setCashierName] = useState("Kasir");

  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountPaid, setAmountPaid] = useState("");
  const [discount, setDiscount] = useState("0");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<PrintedReceipt | null>(null);

  async function loadProducts() {
    if (!supabase) {
      setError("Koneksi database belum tersedia.");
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

      const [membershipResult, profileResult] = await Promise.all([
        supabase
          .from("store_members")
          .select("store_id")
          .eq("user_id", userData.user.id)
          .limit(1)
          .maybeSingle(),

        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", userData.user.id)
          .maybeSingle(),
      ]);

      if (membershipResult.error) throw membershipResult.error;
      if (!membershipResult.data) {
        throw new Error("Toko tidak ditemukan.");
      }

      setStoreId(membershipResult.data.store_id);
      setCashierName(
        profileResult.data?.full_name || "Kasir",
      );

      const [productResult, storeResult] = await Promise.all([
        supabase
          .from("products")
          .select(
            "id,store_id,name,sku,unit,selling_price,stock_quantity",
          )
          .eq("store_id", membershipResult.data.store_id)
          .eq("is_active", true)
          .order("name"),

        supabase
          .from("stores")
          .select("name")
          .eq("id", membershipResult.data.store_id)
          .maybeSingle(),
      ]);

      if (productResult.error) throw productResult.error;
      if (storeResult.error) throw storeResult.error;

      setProducts((productResult.data || []) as Product[]);
      setStoreName(storeResult.data?.name || "Toko");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat produk.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(keyword) ||
        product.sku.toLowerCase().includes(keyword),
    );
  }, [products, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) =>
          total + Number(item.selling_price) * item.quantity,
        0,
      ),
    [cart],
  );

  const discountValue = Math.max(0, Number(discount) || 0);
  const total = Math.max(0, subtotal - discountValue);
  const paid = Math.max(0, Number(amountPaid) || 0);
  const change = Math.max(0, paid - total);

  function addToCart(product: Product) {
    if (product.stock_quantity <= 0) {
      setError("Stok produk sedang habis.");
      return;
    }

    setError("");
    setMessage("");
    setReceipt(null);

    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);

      if (existing) {
        if (existing.quantity >= product.stock_quantity) {
          setError("Jumlah barang sudah mencapai batas stok.");
          return current;
        }

        return current.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [...current, { ...product, quantity: 1 }];
    });
  }

  function updateQuantity(productId: string, quantity: number) {
    if (quantity <= 0) {
      setCart((current) =>
        current.filter((item) => item.id !== productId),
      );
      return;
    }

    const product = products.find((item) => item.id === productId);

    if (product && quantity > product.stock_quantity) {
      setError("Jumlah melebihi stok yang tersedia.");
      return;
    }

    setError("");

    setCart((current) =>
      current.map((item) =>
        item.id === productId ? { ...item, quantity } : item,
      ),
    );
  }

  function removeItem(productId: string) {
    setCart((current) =>
      current.filter((item) => item.id !== productId),
    );
  }

  async function checkout() {
    if (!supabase || !storeId) return;

    if (cart.length === 0) {
      setError("Keranjang belanja masih kosong.");
      return;
    }

    if (discountValue > subtotal) {
      setError("Diskon tidak boleh melebihi subtotal.");
      return;
    }

    if (paid < total) {
      setError("Pembayaran masih kurang.");
      return;
    }

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      // Simpan salinan keranjang sebelum dikosongkan.
      const purchasedItems = cart.map((item) => ({ ...item }));
      const purchasedCustomerName = customerName.trim();
      const purchasedCustomerPhone = customerPhone.trim();
      const purchasedPaymentMethod = paymentMethod;

      const { data, error: checkoutError } = await supabase.rpc(
        "checkout_sale",
        {
          p_store_id: storeId,
          p_items: purchasedItems.map((item) => ({
            product_id: item.id,
            quantity: item.quantity,
          })),
          p_discount: discountValue,
          p_payment_method: purchasedPaymentMethod,
          p_amount_paid: paid,
          p_customer_name: purchasedCustomerName || null,
          p_customer_phone: purchasedCustomerPhone || null,
        },
      );

      if (checkoutError) throw checkoutError;

      const result = data as CheckoutResult;

      if (!result?.success || !result.sale_id) {
        throw new Error("Transaksi belum berhasil disimpan.");
      }

      setReceipt({
        transaction: result,
        items: purchasedItems,
        storeName,
        cashierName,
        customerName: purchasedCustomerName,
        customerPhone: purchasedCustomerPhone,
        paymentMethod: purchasedPaymentMethod,
        createdAt: new Date().toISOString(),
      });

      setMessage("Transaksi berhasil disimpan.");
      setCart([]);
      setDiscount("0");
      setAmountPaid("");
      setCustomerName("");
      setCustomerPhone("");

      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Transaksi gagal diproses.",
      );
    } finally {
      setProcessing(false);
    }
  }

  function printReceipt() {
    if (!receipt) return;

    window.print();
  }

  function paymentLabel(method: string) {
    if (method === "cash") return "Tunai";
    if (method === "transfer") return "Transfer";
    return "Lainnya";
  }

  return (
    <main className="pos-page">
      <div className="pos-heading">
        <div>
          <div className="eyebrow">POINT OF SALE</div>
          <h1>Kasir / POS</h1>
          <p className="page-subtitle">
            Pilih produk dan proses transaksi tokomu.
          </p>
        </div>

        <button
          className="pos-refresh"
          type="button"
          onClick={() => void loadProducts()}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Muat ulang produk
        </button>
      </div>

      {error && <div className="inventory-error">{error}</div>}
      {message && <div className="inventory-message">{message}</div>}

      {receipt && (
        <section className="pos-receipt-success">
          <CheckCircle2 size={23} />

          <div className="pos-receipt-success-content">
            <strong>Transaksi berhasil!</strong>

            <span>
              Nomor struk: {receipt.transaction.receipt_number}
            </span>

            <span>
              Total: {formatMoney(receipt.transaction.total, currency)}
            </span>

            <span>
              Kembalian: {formatMoney(receipt.transaction.change, currency)}
            </span>

            <button
              type="button"
              className="pos-print-button"
              onClick={printReceipt}
            >
              <Printer size={16} />
              Cetak struk
            </button>
          </div>
        </section>
      )}

      <div className="pos-layout">
        <section className="pos-products-panel">
          <div className="pos-panel-heading">
            <div>
              <h2>Pilih produk</h2>
              <p>{filteredProducts.length} produk tersedia</p>
            </div>
          </div>

          <div className="pos-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama produk atau SKU..."
            />
          </div>

          {loading ? (
            <div className="inventory-empty">Memuat produk...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="inventory-empty">
              Produk tidak ditemukan.
            </div>
          ) : (
            <div className="pos-product-grid">
              {filteredProducts.map((product) => (
                <button
                  type="button"
                  className="pos-product-card"
                  key={product.id}
                  disabled={product.stock_quantity <= 0}
                  onClick={() => addToCart(product)}
                >
                  <span className="pos-product-icon">
                    <ShoppingCart size={21} />
                  </span>

                  <strong>{product.name}</strong>
                  <small>{product.sku}</small>

                  <span className="pos-product-price">
                    {formatMoney(
                      Number(product.selling_price),
                      currency,
                    )}
                  </span>

                  <span className="pos-product-stock">
                    Stok: {product.stock_quantity} {product.unit}
                  </span>

                  {product.stock_quantity <= 0 && (
                    <span className="pos-out-stock">Stok habis</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="pos-cart-panel">
          <div className="pos-cart-heading">
            <div>
              <h2>
                <ShoppingCart size={19} />
                Keranjang
              </h2>

              <p>{cart.length} jenis produk</p>
            </div>
          </div>

          {cart.length === 0 ? (
            <div className="pos-cart-empty">
              <ShoppingCart size={34} />
              <strong>Keranjang masih kosong</strong>
              <span>Pilih produk untuk memulai transaksi.</span>
            </div>
          ) : (
            <div className="pos-cart-items">
              {cart.map((item) => (
                <div className="pos-cart-item" key={item.id}>
                  <div className="pos-cart-item-info">
                    <strong>{item.name}</strong>

                    <span>
                      {formatMoney(
                        Number(item.selling_price),
                        currency,
                      )}{" "}
                      / {item.unit}
                    </span>
                  </div>

                  <div className="pos-quantity">
                    <button
                      type="button"
                      aria-label="Kurangi jumlah"
                      onClick={() =>
                        updateQuantity(item.id, item.quantity - 1)
                      }
                    >
                      <Minus size={13} />
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      type="button"
                      aria-label="Tambah jumlah"
                      onClick={() =>
                        updateQuantity(item.id, item.quantity + 1)
                      }
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <strong className="pos-line-total">
                    {formatMoney(
                      Number(item.selling_price) * item.quantity,
                      currency,
                    )}
                  </strong>

                  <button
                    type="button"
                    className="pos-remove"
                    aria-label="Hapus produk dari keranjang"
                    onClick={() => removeItem(item.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pos-customer-fields">
            <label>
              Nama pelanggan (opsional)
              <input
                value={customerName}
                onChange={(event) =>
                  setCustomerName(event.target.value)
                }
                placeholder="Nama pelanggan"
              />
            </label>

            <label>
              Nomor telepon (opsional)
              <input
                value={customerPhone}
                onChange={(event) =>
                  setCustomerPhone(event.target.value)
                }
                placeholder="08xxxxxxxxxx"
              />
            </label>
          </div>

          <div className="pos-payment-fields">
            <label>
              Diskon ({currency})
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
              />
            </label>

            <label>
              Metode pembayaran
              <select
                value={paymentMethod}
                onChange={(event) =>
                  setPaymentMethod(event.target.value)
                }
              >
                <option value="cash">Tunai</option>
                <option value="transfer">Transfer</option>
                <option value="other">Lainnya</option>
              </select>
            </label>

            <label>
              Jumlah dibayar ({currency})
              <input
                type="number"
                min="0"
                step="0.01"
                value={amountPaid}
                onChange={(event) =>
                  setAmountPaid(event.target.value)
                }
                placeholder="Masukkan nominal pembayaran"
              />
            </label>
          </div>

          <div className="pos-summary">
            <div>
              <span>Subtotal</span>
              <strong>{formatMoney(subtotal, currency)}</strong>
            </div>

            <div>
              <span>Diskon</span>
              <strong>
                -{formatMoney(discountValue, currency)}
              </strong>
            </div>

            <div className="pos-total">
              <span>Total pembayaran</span>
              <strong>{formatMoney(total, currency)}</strong>
            </div>

            <div>
              <span>Kembalian</span>
              <strong>{formatMoney(change, currency)}</strong>
            </div>
          </div>

          <button
            type="button"
            className="pos-checkout-button"
            disabled={
              processing ||
              loading ||
              cart.length === 0 ||
              paid < total
            }
            onClick={() => void checkout()}
          >
            <CreditCard size={18} />

            {processing ? "Memproses transaksi..." : "Proses pembayaran"}
          </button>

          <p className="pos-payment-note">
            Pastikan pembayaran sudah diterima sebelum memproses transaksi.
          </p>
        </section>
      </div>

      {/* STRUK KHUSUS CETAK THERMAL 58 MM */}

      {receipt && (
        <section className="pos-print-area">
          <div className="receipt-brand">
            <h1>MADURAMART</h1>
            <strong>{receipt.storeName}</strong>
            <p>Bukti Transaksi Pembelian</p>
          </div>

          <div className="receipt-divider" />

          <div className="receipt-meta">
            <div>
              <span>No. Struk</span>
              <span>{receipt.transaction.receipt_number}</span>
            </div>

            <div>
              <span>Tanggal</span>
              <span>
                {new Date(receipt.createdAt).toLocaleString("id-ID", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </div>

            <div>
              <span>Kasir</span>
              <span>{receipt.cashierName}</span>
            </div>

            {receipt.customerName && (
              <div>
                <span>Pelanggan</span>
                <span>{receipt.customerName}</span>
              </div>
            )}

            {receipt.customerPhone && (
              <div>
                <span>Telepon</span>
                <span>{receipt.customerPhone}</span>
              </div>
            )}
          </div>

          <div className="receipt-divider" />

          <div className="receipt-items">
            {receipt.items.map((item) => (
              <div className="receipt-item" key={item.id}>
                <strong>{item.name}</strong>

                <div>
                  <span>
                    {item.quantity} x{" "}
                    {formatMoney(Number(item.selling_price), currency)}
                  </span>

                  <strong>
                    {formatMoney(
                      Number(item.selling_price) * item.quantity,
                      currency,
                    )}
                  </strong>
                </div>
              </div>
            ))}
          </div>

          <div className="receipt-divider" />

          <div className="receipt-totals">
            <div>
              <span>Subtotal</span>
              <strong>
                {formatMoney(receipt.transaction.subtotal, currency)}
              </strong>
            </div>

            <div>
              <span>Diskon</span>
              <strong>
                -{formatMoney(receipt.transaction.discount, currency)}
              </strong>
            </div>

            <div className="receipt-grand-total">
              <span>TOTAL</span>
              <strong>
                {formatMoney(receipt.transaction.total, currency)}
              </strong>
            </div>

            <div>
              <span>Metode bayar</span>
              <strong>{paymentLabel(receipt.paymentMethod)}</strong>
            </div>

            <div>
              <span>Dibayar</span>
              <strong>
                {formatMoney(receipt.transaction.amount_paid, currency)}
              </strong>
            </div>

            <div>
              <span>Kembalian</span>
              <strong>
                {formatMoney(receipt.transaction.change, currency)}
              </strong>
            </div>
          </div>

          <div className="receipt-divider" />

          <div className="receipt-footer">
            <strong>Terima kasih telah berbelanja!</strong>
            <p>Simpan struk ini sebagai bukti transaksi.</p>
            <small>Powered by MaduraMart</small>
          </div>
        </section>
      )}
    </main>
  );
}
