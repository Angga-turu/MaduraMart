import { useCallback, useEffect, useState } from "react";
import { History, RefreshCw, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { supabase } from "../../lib/supabase";

type StockMovement = {
  id: string;
  product_id: string;
  movement_type: "in" | "out" | "adjustment";
  quantity_change: number;
  stock_before: number;
  stock_after: number;
  note: string | null;
  performed_by: string;
  created_at: string;
  products: {
    name: string;
    sku: string;
  } | null;
};

export function StockMovementHistory({
  storeId,
}: {
  storeId: string;
}) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMovements = useCallback(async () => {
    if (!supabase || !storeId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error: queryError } = await supabase
      .from("stock_movements")
      .select(`
        id,
        product_id,
        movement_type,
        quantity_change,
        stock_before,
        stock_after,
        note,
        performed_by,
        created_at,
        products (
          name,
          sku
        )
      `)
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (queryError) {
      setError(queryError.message);
      setMovements([]);
    } else {
      setMovements((data || []) as unknown as StockMovement[]);
    }

    setLoading(false);
  }, [storeId]);

  useEffect(() => {
    void loadMovements();
  }, [loadMovements]);

  function formatDate(value: string) {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  }

  function formatQuantity(value: number) {
    return Number(value).toLocaleString("id-ID", {
      maximumFractionDigits: 3,
    });
  }

  return (
    <section className="stock-history">
      <div className="stock-history-heading">
        <div>
          <h2>
            <History size={19} />
            Riwayat pergerakan stok
          </h2>
          <p>Catatan perubahan stok produk tokomu.</p>
        </div>

        <button
          type="button"
          className="stock-history-refresh"
          onClick={() => void loadMovements()}
          disabled={loading}
        >
          <RefreshCw size={15} />
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </div>

      {error && (
        <div className="inventory-error">
          Gagal memuat riwayat stok: {error}
        </div>
      )}

      {loading ? (
        <div className="inventory-empty">
          Memuat riwayat pergerakan stok...
        </div>
      ) : movements.length === 0 ? (
        <div className="inventory-empty">
          <History size={28} />
          <strong>Belum ada riwayat stok</strong>
          <span>
            Perubahan stok akan tercatat otomatis di bagian ini.
          </span>
        </div>
      ) : (
        <div className="stock-history-table-wrap">
          <table className="stock-history-table">
            <thead>
              <tr>
                <th>WAKTU</th>
                <th>PRODUK</th>
                <th>JENIS</th>
                <th>PERUBAHAN</th>
                <th>STOK SEBELUM</th>
                <th>STOK SESUDAH</th>
                <th>CATATAN</th>
                <th>AKUN</th>
              </tr>
            </thead>

            <tbody>
              {movements.map((movement) => {
                const isIncoming =
                  movement.movement_type === "in";

                return (
                  <tr key={movement.id}>
                    <td>{formatDate(movement.created_at)}</td>

                    <td>
                      <strong>
                        {movement.products?.name || "Produk tidak ditemukan"}
                      </strong>
                      <small>
                        {movement.products?.sku || "-"}
                      </small>
                    </td>

                    <td>
                      <span
                        className={`stock-movement-badge ${
                          isIncoming ? "incoming" : "outgoing"
                        }`}
                      >
                        {isIncoming ? (
                          <ArrowDownLeft size={13} />
                        ) : (
                          <ArrowUpRight size={13} />
                        )}
                        {isIncoming ? "Stok masuk" : "Stok keluar"}
                      </span>
                    </td>

                    <td
                      className={
                        isIncoming
                          ? "stock-quantity-positive"
                          : "stock-quantity-negative"
                      }
                    >
                      {isIncoming ? "+" : ""}
                      {formatQuantity(movement.quantity_change)}
                    </td>

                    <td>{formatQuantity(movement.stock_before)}</td>

                    <td>
                      <strong>
                        {formatQuantity(movement.stock_after)}
                      </strong>
                    </td>

                    <td>{movement.note || "-"}</td>

                    <td>
                      <span title={movement.performed_by}>
                        {movement.performed_by.slice(0, 8)}...
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="stock-history-footer">
        Menampilkan maksimal 100 perubahan stok terbaru.
      </div>
    </section>
  );
}
