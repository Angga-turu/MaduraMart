import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { formatMoney, type CurrencyCode } from "../../lib/currency";

type Product = {id:string;store_id:string;name:string;sku:string;barcode:string|null;unit:string;selling_price:number;stock_quantity:number;min_stock:number};
export function ProductInventoryPage({currency}:{currency:CurrencyCode}) {
 const [rows,setRows]=useState<Product[]>([]),[storeId,setStoreId]=useState(""),[loading,setLoading]=useState(true);
 const [name,setName]=useState(""),[sku,setSku]=useState(""),[price,setPrice]=useState(""),[stock,setStock]=useState("0");
 const [query,setQuery]=useState(""),[error,setError]=useState(""),[message,setMessage]=useState("");
 async function reload(){
  if(!supabase)return;
  setLoading(true);setError("");
  const {data:u}=await supabase.auth.getUser();
  if(!u.user){setError("Silakan login kembali.");setLoading(false);return;}
  const {data:m,error:me}=await supabase.from("store_members").select("store_id").eq("user_id",u.user.id).limit(1).maybeSingle();
  if(me||!m){setError(me?.message||"Toko tidak ditemukan.");setLoading(false);return;}
  setStoreId(m.store_id);
  const {data,error:e}=await supabase.from("products").select("id,store_id,name,sku,barcode,unit,selling_price,stock_quantity,min_stock").eq("store_id",m.store_id).order("name");
  if(e)setError("Pastikan migrasi Fase 3 sudah dijalankan. "+e.message);else setRows(data||[]);
  setLoading(false);
 }
 useEffect(()=>{void reload();},[]);
 async function addProduct(e:React.FormEvent){
  e.preventDefault();if(!supabase||!storeId)return;
  setError("");setMessage("");
  const {data,error:e1}=await supabase.from("products").insert({store_id:storeId,name:name.trim(),sku:sku.trim(),selling_price:Number(price),stock_quantity:0}).select("id").single();
  if(e1){setError(e1.message);return;}
  const qty=Number(stock);
  if(qty>0){const {error:e2}=await supabase.rpc("adjust_product_stock",{p_product_id:data.id,p_quantity_change:qty,p_note:"Stok awal"});if(e2)setError(e2.message);}
  setName("");setSku("");setPrice("");setStock("0");setMessage("Produk berhasil disimpan.");await reload();
 }
 async function adjust(p:Product,dir:1|-1){
  const raw=window.prompt(`Jumlah stok ${dir===1?"masuk":"keluar"} untuk ${p.name}:`);if(raw===null)return;
  const qty=Number(raw);if(!Number.isFinite(qty)||qty<=0){setError("Jumlah harus lebih dari nol.");return;}
  const {error:e}=await supabase?.rpc("adjust_product_stock",{p_product_id:p.id,p_quantity_change:qty*dir,p_note:dir===1?"Stok masuk":"Stok keluar"})||{error:new Error("Supabase tidak tersedia")};
  if(e)setError(e.message);else{setMessage("Stok berhasil diperbarui.");await reload();}
 }
 const visible=rows.filter(p=>(p.name+" "+p.sku+" "+(p.barcode||"")).toLowerCase().includes(query.toLowerCase()));
 return <main className="inventory-page"><div className="eyebrow">INVENTARIS TOKO</div><h1>Produk & Persediaan</h1><p className="page-subtitle">Kelola katalog produk dan pantau jumlah stok toko.</p>
 <section className="inventory-cards"><div><span>Total produk</span><strong>{rows.length}</strong></div><div><span>Stok menipis</span><strong>{rows.filter(p=>p.stock_quantity<=p.min_stock).length}</strong></div></section>
 <form className="inventory-add" onSubmit={addProduct}><h2>Tambah produk</h2><input required placeholder="Nama produk" value={name} onChange={e=>setName(e.target.value)}/><input required placeholder="SKU unik, contoh BR-001" value={sku} onChange={e=>setSku(e.target.value)}/><input required type="number" min="0" step="0.01" placeholder="Harga jual" value={price} onChange={e=>setPrice(e.target.value)}/><input type="number" min="0" step="0.001" placeholder="Stok awal" value={stock} onChange={e=>setStock(e.target.value)}/><button type="submit">Simpan produk</button></form>
 <input className="inventory-search" placeholder="Cari produk atau SKU..." value={query} onChange={e=>setQuery(e.target.value)}/>
 {error&&<p className="inventory-error">{error}</p>}{message&&<p className="inventory-message">{message}</p>}
 <div className="panel inventory-list">{loading?"Memuat produk...":visible.length===0?"Belum ada produk. Tambahkan produk pertama.":<div className="table-wrap"><table><thead><tr><th>PRODUK</th><th>SKU</th><th>HARGA</th><th>STOK</th><th>AKSI STOK</th></tr></thead><tbody>{visible.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.sku}</td><td>{formatMoney(Number(p.selling_price),currency)}</td><td>{p.stock_quantity} {p.unit}</td><td><button onClick={()=>void adjust(p,1)}>Masuk</button> <button onClick={()=>void adjust(p,-1)}>Keluar</button></td></tr>)}</tbody></table></div>}</div>
 </main>;
}
