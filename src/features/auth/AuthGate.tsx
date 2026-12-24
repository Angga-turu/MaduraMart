import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ArrowRight, LockKeyhole, Mail, Store, UserRound } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";

type Props = { children: ReactNode };

type MembershipRow = {
  store_id: string;
  role: string;
  stores: { name: string } | { name: string }[] | null;
};

export function AuthGate({ children }: Props) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [storeName, setStoreName] = useState("");
  const [membership, setMembership] = useState<MembershipRow | null>(null);
  const [checkingStore, setCheckingStore] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setChecking(false);
      return;
    }
    let alive = true;
    client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!alive) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setChecking(false);
    });
    const { data: listener } = client.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
      setSession(nextSession);
      setNotice("");
      setError("");
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    let alive = true;
    async function loadMembership() {
      if (!client || !session?.user) {
        setMembership(null);
        setCheckingStore(false);
        return;
      }
      setCheckingStore(true);
      const { data, error: membershipError } = await client
        .from("store_members")
        .select("store_id, role, stores(name)")
        .eq("user_id", session.user.id)
        .limit(1)
        .maybeSingle();
      if (!alive) return;
      if (membershipError) {
        setError("Belum dapat memeriksa toko. Pastikan migrasi database Fase 2 sudah dijalankan. " + membershipError.message);
        setMembership(null);
      } else {
        setMembership(data as MembershipRow | null);
      }
      setCheckingStore(false);
    }
    void loadMembership();
    return () => { alive = false; };
  }, [session]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    if (!client) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      if (mode === "register") {
        const { data, error: authError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (authError) throw authError;
        if (!data.session) {
          setNotice("Akun berhasil didaftarkan. Buka email kamu untuk verifikasi, lalu kembali ke sini untuk login.");
        } else {
          setNotice("Akun berhasil dibuat. Silakan lanjutkan pengaturan toko.");
        }
      } else if (mode === "forgot") {
        const { error: resetError } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/`,
        });
        if (resetError) throw resetError;
        setNotice("Tautan pemulihan password sudah diminta. Periksa email kamu.");
      } else if (mode === "reset") {
        const { error: updateError } = await client.auth.updateUser({ password });
        if (updateError) throw updateError;
        setMode("login");
        setPassword("");
        setNotice("Password berhasil diperbarui. Silakan login kembali.");
      } else {
        const { error: loginError } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (loginError) throw loginError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function createStore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    if (!client || !session?.user) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const { error: createError } = await client.rpc("create_first_store", {
        p_store_name: storeName.trim(),
      });
      if (createError) throw createError;
      const { data, error: reloadError } = await client
        .from("store_members")
        .select("store_id, role, stores(name)")
        .eq("user_id", session.user.id)
        .limit(1)
        .maybeSingle();
      if (reloadError) throw reloadError;
      setMembership(data as MembershipRow | null);
      setNotice("Toko berhasil dibuat. Masa percobaan gratis 7 hari sudah dimulai.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Toko belum berhasil dibuat.");
    } finally {
      setLoading(false);
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <div className="auth-brand"><span><Store size={23}/></span><div><strong>MaduraMart</strong><small>Kelola Toko, Mudahkan Bisnis</small></div></div>
          <h1>Hubungkan database MaduraMart</h1>
          <p>Konfigurasi Supabase belum ditemukan. Buat file <code>.env.local</code> di folder utama proyek, lalu isi Project URL dan Publishable Key.</p>
          <pre>VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co{"\n"}VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...</pre>
          <p className="auth-hint">Setelah menyimpan file, jalankan ulang server dengan <code>npm run dev</code>.</p>
        </section>
      </div>
    );
  }

  const client = supabase;

  if (checking) return <div className="auth-screen"><div className="auth-card">Memeriksa sesi MaduraMart...</div></div>;

  if (session && checkingStore) return <div className="auth-screen"><div className="auth-card">Memeriksa akses toko...</div></div>;

  if (session && !membership) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <div className="auth-brand"><span><Store size={23}/></span><div><strong>MaduraMart</strong><small>Kelola Toko, Mudahkan Bisnis</small></div></div>
          <div className="auth-kicker">PENGATURAN AWAL</div>
          <h1>Buat toko pertamamu</h1>
          <p>Akun sudah masuk. Beri nama toko untuk membuat workspace pertama dan memulai trial gratis 7 hari.</p>
          <form onSubmit={createStore} className="auth-form">
            <label>Nama toko<input required minLength={2} maxLength={100} value={storeName} onChange={e => setStoreName(e.target.value)} placeholder="Contoh: Toko Madura Jaya"/></label>
            <button className="auth-submit" disabled={loading}>{loading ? "Membuat toko..." : "Buat toko"} <ArrowRight size={17}/></button>
          </form>
          {notice && <div className="auth-notice">{notice}</div>}
          {error && <div className="auth-error">{error}</div>}
          <button className="auth-link" onClick={() => void client.auth.signOut()}>Keluar dari akun</button>
        </section>
      </div>
    );
  }

  if (session && membership) {
    const storeRelation = Array.isArray(membership.stores) ? membership.stores[0] : membership.stores;
    return (
      <>
        <div className="auth-session-strip">
          <span>{storeRelation?.name ?? "Toko MaduraMart"} · {membership.role}</span>
          <span>{session.user.email}</span>
          <button onClick={() => void client.auth.signOut()}>Keluar</button>
        </div>
        {children}
      </>
    );
  }

  return (
    <div className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand"><span><Store size={23}/></span><div><strong>MaduraMart</strong><small>Kelola Toko, Mudahkan Bisnis</small></div></div>
        <div className="auth-kicker">SMART POINT OF SALE</div>
        <h1>{mode === "login" ? "Selamat datang kembali" : mode === "register" ? "Buat akun MaduraMart" : mode === "reset" ? "Buat password baru" : "Pulihkan password"}</h1>
        <p>{mode === "login" ? "Masuk untuk melanjutkan pengelolaan tokomu." : mode === "register" ? "Daftar akun untuk mulai mengelola bisnis." : mode === "reset" ? "Masukkan password baru untuk akun MaduraMart kamu." : "Kami akan mengirim tautan pemulihan ke email kamu."}</p>
        <form onSubmit={handleSubmit} className="auth-form">
          {mode === "register" && <label>Nama lengkap<div className="auth-input"><UserRound size={17}/><input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Nama kamu"/></div></label>}
          <label>Email<div className="auth-input"><Mail size={17}/><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@email.com"/></div></label>
          {mode !== "forgot" && <label>Password<div className="auth-input"><LockKeyhole size={17}/><input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimal 8 karakter"/></div></label>}
          <button className="auth-submit" disabled={loading}>{loading ? "Memproses..." : mode === "login" ? "Masuk" : mode === "register" ? "Daftar akun" : mode === "reset" ? "Simpan password baru" : "Kirim tautan pemulihan"} <ArrowRight size={17}/></button>
        </form>
        {notice && <div className="auth-notice">{notice}</div>}
        {error && <div className="auth-error">{error}</div>}
        <div className="auth-links">
          {mode === "login" ? <><button onClick={() => {setMode("register");setError("");setNotice("");}}>Belum punya akun? Daftar</button><button onClick={() => {setMode("forgot");setError("");setNotice("");}}>Lupa password?</button></> : mode !== "reset" ? <button onClick={() => {setMode("login");setError("");setNotice("");}}>Kembali ke login</button> : null}
        </div>
      </section>
    </div>
  );
}
