
import { useState, type ReactNode } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Box, ChartNoAxesCombined,
  ChevronDown, CircleHelp, CreditCard, LayoutDashboard, Menu, Package,
  Settings, ShoppingBag, ShoppingCart, Store, Users, Wallet, X,
} from "lucide-react";

import {
  salesSeries,
  recentTransactions,
  topProducts,
} from "../features/dashboard/mockData";

import { formatMoney, type CurrencyCode } from "../lib/currency";
import { SalesChart } from "../features/dashboard/SalesChart";
import { AuthGate } from "../features/auth/AuthGate";
import { ProductInventoryPage } from "../features/inventory/ProductInventoryPage";
import { POSPage } from "../features/pos/POSPage";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  group: string;
};

const navItems: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, group: "MENU UTAMA" },
  { label: "Kasir / POS", icon: ShoppingCart, group: "MENU UTAMA" },
  { label: "Produk", icon: Package, group: "INVENTARIS" },
  { label: "Persediaan", icon: Box, group: "INVENTARIS" },
  { label: "Pelanggan", icon: Users, group: "INVENTARIS" },
  { label: "Laporan", icon: ChartNoAxesCombined, group: "BISNIS" },
  { label: "Keuangan", icon: Wallet, group: "BISNIS" },
  { label: "Langganan", icon: CreditCard, group: "PENGATURAN" },
  { label: "Pengaturan", icon: Settings, group: "PENGATURAN" },
];

const currencyOptions: CurrencyCode[] = [
  "IDR",
  "USD",
  "SGD",
  "MYR",
  "EUR",
];

function DashboardApp() {
  const [active, setActive] = useState("Dashboard");
  const [currency, setCurrency] = useState<CurrencyCode>("IDR");
  const [mobileOpen, setMobileOpen] = useState(false);

  const grouped = navItems.reduce<Record<string, NavItem[]>>(
    (acc, item) => {
      acc[item.group] ??= [];
      acc[item.group].push(item);
      return acc;
    },
    {}
  );

  return (
    <div className="app-shell">

      {mobileOpen && (
        <button
          className="mobile-scrim"
          aria-label="Tutup menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>

        <div className="brand">
          <div className="brand-mark">
            <Store size={22} strokeWidth={2.4} />
          </div>

          <div>
            <div className="brand-name">MaduraMart</div>
            <div className="brand-caption">SMART POINT OF SALE</div>
          </div>

          <button
            className="icon-button sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup navigasi"
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">M</div>

          <div className="workspace-copy">
            <strong>Toko Madura Jaya</strong>
            <span>Workspace demo</span>
          </div>

          <ChevronDown size={16} className="muted-icon" />
        </div>

        <nav className="side-nav" aria-label="Navigasi utama">
          {Object.entries(grouped).map(([group, items]) => (
            <div className="nav-group" key={group}>
              <div className="nav-heading">{group}</div>

              {items.map(({ label, icon: Icon }) => (
                <button
                  key={label}
                  className={`nav-link ${
                    active === label ? "active" : ""
                  }`}
                  onClick={() => {
                    setActive(label);
                    setMobileOpen(false);
                  }}
                >
                  <Icon size={18} />
                  <span>{label}</span>

                  {label === "Kasir / POS" && (
                    <span className="nav-dot" />
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={17} />
            </div>

            <strong>Butuh bantuan?</strong>

            <p>
              Pusat bantuan MaduraMart siap membantu.
            </p>

            <button onClick={() => setActive("Pusat Bantuan")}>
              Kunjungi bantuan <span>→</span>
            </button>
          </div>

          <div className="sidebar-footer">
            <span className="online-dot" />
            Sistem demo aktif
            <span className="version">v0.1.0</span>
          </div>
        </div>
      </aside>

      <main className="main-area">

        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka navigasi"
            >
              <Menu size={21} />
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="crumb-sep">/</span>
              <strong>{active}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="currency-picker">
              <span>Mata uang</span>

              <select
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as CurrencyCode)
                }
                aria-label="Pilih mata uang"
              >
                {currencyOptions.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>

            <button
              className="icon-button notification-button"
              aria-label="Notifikasi"
            >
              <Bell size={19} />
              <i />
            </button>

            <div className="profile-chip">
              <div className="profile-avatar">A</div>

              <div className="profile-text">
                <strong>Admin Toko</strong>
                <span>Pemilik</span>
              </div>

              <ChevronDown size={15} />
            </div>
          </div>
        </header>

       {/* HALAMAN KASIR */}
{active === "Kasir / POS" ? (
  <POSPage currency={currency} />
) : active === "Produk" || active === "Persediaan" ? (
  <ProductInventoryPage currency={currency} />
) : (

          /* HALAMAN DASHBOARD */
          <div className="page-content">

            <div className="welcome-row">
              <div>
                <div className="eyebrow">
                  <span className="eyebrow-line" />
                  DASHBOARD TOKO
                </div>

                <h1>
                  Selamat pagi, Admin <span>👋</span>
                </h1>

                <p className="page-subtitle">
                  Berikut ringkasan performa toko kamu hari ini.
                </p>
              </div>

              <div className="date-pill">
                <Activity size={15} />
                Kamis, 24 Desember 2026
              </div>
            </div>

            <div className="demo-banner">
              <div className="demo-banner-icon">
                <Activity size={17} />
              </div>

              <div>
                <strong>Mode pratinjau</strong>
                <span>
                  Angka dan transaksi di bawah ini adalah data contoh,
                  belum terhubung ke database.
                </span>
              </div>

              <span className="demo-tag">DEMO</span>
            </div>

            <section
              className="stats-grid"
              aria-label="Ringkasan bisnis"
            >
              <StatCard
                title="Total penjualan"
                value={formatMoney(12845000, currency)}
                change="+12,8%"
                positive
                note="dibanding periode sebelumnya"
                icon={<Wallet size={19} />}
                tone="green"
              />

              <StatCard
                title="Total transaksi"
                value="184"
                change="+8,2%"
                positive
                note="dibanding periode sebelumnya"
                icon={<ShoppingBag size={19} />}
                tone="blue"
              />

              <StatCard
                title="Produk terjual"
                value="326"
                change="+5,4%"
                positive
                note="dibanding periode sebelumnya"
                icon={<Box size={19} />}
                tone="violet"
              />

              <StatCard
                title="Rata-rata transaksi"
                value={formatMoney(69810, currency)}
                change="-2,1%"
                positive={false}
                note="dibanding periode sebelumnya"
                icon={<CreditCard size={19} />}
                tone="amber"
              />
            </section>

            <section className="content-grid">

              <div className="panel sales-panel">
                <div className="panel-header">
                  <div>
                    <h2>Ikhtisar penjualan</h2>
                    <p>
                      Performa penjualan selama 7 hari terakhir
                    </p>
                  </div>

                  <button className="select-button">
                    7 hari terakhir
                    <ChevronDown size={15} />
                  </button>
                </div>

                <div className="chart-summary">
                  <div>
                    <span>Total penjualan</span>
                    <strong>
                      {formatMoney(12845000, currency)}
                    </strong>
                  </div>

                  <div className="chart-legend">
                    <span />
                    Penjualan
                  </div>
                </div>

                <SalesChart
                  data={salesSeries}
                  currency={currency}
                />
              </div>

              <div className="panel products-panel">
                <div className="panel-header">
                  <div>
                    <h2>Produk terlaris</h2>
                    <p>
                      Produk dengan penjualan tertinggi
                    </p>
                  </div>

                  <button
                    className="more-button"
                    aria-label="Lihat lainnya"
                  >
                    •••
                  </button>
                </div>

                <div className="product-list">
                  {topProducts.map((product, index) => (
                    <div
                      className="product-row"
                      key={product.name}
                    >
                      <div
                        className={`product-thumb product-${index + 1}`}
                      >
                        {product.emoji}
                      </div>

                      <div className="product-info">
                        <strong>{product.name}</strong>
                        <span>{product.category}</span>
                      </div>

                      <div className="product-sales">
                        <strong>{product.sold}</strong>
                        <span>terjual</span>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  className="text-link"
                  onClick={() => setActive("Produk")}
                >
                  Lihat semua produk <span>→</span>
                </button>
              </div>
            </section>

            <section className="panel transactions-panel">
              <div className="panel-header">
                <div>
                  <h2>Transaksi terbaru</h2>
                  <p>
                    Pantau aktivitas penjualan toko kamu
                  </p>
                </div>

                <button
                  className="outline-button"
                  onClick={() => setActive("Kasir / POS")}
                >
                  Buka kasir
                  <ShoppingCart size={15} />
                </button>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID TRANSAKSI</th>
                      <th>PELANGGAN</th>
                      <th>TANGGAL</th>
                      <th>METODE</th>
                      <th>TOTAL</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="transaction-id">
                          {tx.id}
                        </td>

                        <td>
                          <div className="customer-cell">
                            <div className="customer-avatar">
                              {tx.customer.charAt(0)}
                            </div>
                            {tx.customer}
                          </div>
                        </td>

                        <td>{tx.date}</td>
                        <td>{tx.method}</td>

                        <td className="amount-cell">
                          {formatMoney(tx.total, currency)}
                        </td>

                        <td>
                          <span className="status-paid">
                            <i /> Berhasil
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="table-footer">
                <span>
                  Menampilkan {recentTransactions.length} transaksi contoh
                </span>

                <button onClick={() => setActive("Laporan")}>
                  Lihat semua transaksi <span>→</span>
                </button>
              </div>
            </section>

            <footer className="page-footer">
              <span>
                © 2026 MaduraMart. Semua hak dilindungi.
              </span>

              <span>
                Dirancang untuk bisnis yang terus berkembang.
              </span>
            </footer>

          </div>
        )}

      </main>
    </div>
  );
}

function StatCard({
  title,
  value,
  change,
  positive,
  note,
  icon,
  tone,
}: {
  title: string;
  value: string;
  change: string;
  positive: boolean;
  note: string;
  icon: ReactNode;
  tone: string;
}) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <div className={`stat-icon ${tone}`}>{icon}</div>
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-bottom">
        <span className={`change ${positive ? "positive" : "negative"}`}>
          {positive ? (
            <ArrowUpRight size={14} />
          ) : (
            <ArrowDownRight size={14} />
          )}
          {change}
        </span>

        <span>{note}</span>
      </div>
    </article>
  );
}

export default function App() {
  return (
    <AuthGate>
      <DashboardApp />
    </AuthGate>
  );
}
