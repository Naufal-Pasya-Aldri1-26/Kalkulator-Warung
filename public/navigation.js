'use strict';
/* WarungDB — helper UI bersama. Semua data berasal dari API server (server.js dan routes/). */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>(n<0?'-':'')+'Rp\u00a0'+Math.abs(+n).toLocaleString('id-ID',{maximumFractionDigits:2});
const iso=o=>{const d=new Date();d.setDate(d.getDate()+o);return d.toLocaleDateString('sv-SE')};
const fd=s=>new Date(s+'T00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
/* Ubah nilai tanggal dari server ('YYYY-MM-DD HH:MM:SS' atau ISO) menjadi 'YYYY-MM-DD'. */
const dt=v=>{if(!v)return '';const s=String(v);if(/^\d{4}-\d{2}-\d{2}/.test(s)&&!s.includes('T'))return s.slice(0,10);const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('sv-SE')};
const IC={book:'M4 5a2 2 0 012-2h6v18H6a2 2 0 01-2-2zM12 3h6a2 2 0 012 2v14a2 2 0 01-2 2h-6',cart:'M3 4h3l2 11h10l2-8H7M10 20h.01M17 20h.01',wallet:'M3 7h17v13H3zM3 7l3-3h11v3M16 13h2',box:'M12 3l9 4.5v9L12 21l-9-4.5v-9zM3 7.5l9 4.5 9-4.5M12 12v9',download:'M12 3v12m-5-5l5 5 5-5M4 20h16',alert:'M12 3l10 18H2zM12 10v4M12 17.5h.01',check:'M5 4h14v17H5zM9 4v3h6V4M9 13l2 2 4-4',list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',clock:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',chart:'M4 20V4M4 20h16M8 16v-5M13 16V8M18 16v-3',db:'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',out:'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',menu:'M4 6h16M4 12h16M4 18h16',plus:'M12 5v14M5 12h14',search:'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',x:'M6 6l12 12M18 6L6 18',store:'M4 9l1-5h14l1 5M4 9v11h16V9M4 9c0 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 4 2 4 0M10 20v-5h4v5'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

/* ---------- API ---------- */
/* Permintaan dasar: cookie sesi ikut terkirim; 401 → kembali ke halaman login. */
async function req(url,o={}){
  let r;
  try{r=await fetch(url,{credentials:'same-origin',...o})}
  catch(e){throw Object.assign(new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.'),{status:0})}
  if(r.status===401){location.href='/login.html';throw Object.assign(new Error('Sesi berakhir. Silakan login kembali.'),{status:401})}
  return r;
}
/* Permintaan JSON. Body berupa objek akan di-stringify. Error membawa .status dan pesan dari server. */
async function api(url,o={}){
  const opt={...o,headers:{Accept:'application/json',...(o.body!==undefined?{'Content-Type':'application/json'}:{}),...o.headers}};
  if(o.body!==undefined&&typeof o.body!=='string')opt.body=JSON.stringify(o.body);
  const r=await req(url,opt);
  let d=null;try{d=await r.json()}catch(e){}
  if(!r.ok)throw Object.assign(new Error((d&&d.error)||`Terjadi kesalahan pada server (${r.status}).`),{status:r.status,data:d});
  return d;
}
/* Tampilkan pesan error sebagai toast (kecuali 401, karena halaman sudah dialihkan). */
const oops=e=>{if(e&&e.status!==401)toast(e.message||'Terjadi kesalahan.','err')};
const loading=(t='Memuat data…')=>`<p class="cnt" role="status">${t}</p>`;
const errHtml=e=>`<b>Data gagal dimuat.</b><br>${esc(e.message)}<br><button type="button" class="btn s" data-retry style="margin-top:12px">Coba lagi</button>`;
function showErr(el,e,retry,wrap=true){
  if(!e||e.status===401)return;
  el.innerHTML=wrap?`<div class="card empty" role="alert">${errHtml(e)}</div>`:errHtml(e);
  $('[data-retry]',el).onclick=retry;
}
/* Barang dari server → bentuk ringkas yang dipakai UI. */
const mapP=r=>({id:Number(r.id_barang),n:r.nama_barang,b:Number(r.harga_beli),j:Number(r.harga_jual),s:Number(r.stok),m:Number(r.stok_minimum)});

const CAT=['Listrik','Transportasi','Kebersihan','Perlengkapan','Perawatan','Lainnya'];
const stt=p=>p.s<=0?'habis':p.s<=p.m?'rendah':'aman';
const bd=p=>{const k=stt(p);return`<span class="bd ${k}"><i></i>${{aman:'Aman',rendah:'Stok rendah',habis:'Habis'}[k]}</span>`};

/* ---------- shared UI ---------- */
const toast=(m,k='ok')=>{const e=document.createElement('div');e.className='toast '+k;e.textContent=m;$('#ts').append(e);setTimeout(()=>{e.classList.add('out');setTimeout(()=>e.remove(),220)},4200)};
const dlg=$('#dlg');dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
function ask(title,body,label,cb,danger){
  dlg.innerHTML=`<form method="dialog" class="dc"><h2>${title}</h2><p>${body}</p><div class="da"><button class="btn s" value="x">Batal</button><button class="btn ${danger?'d':'p'}" value="ok" autofocus>${label}</button></div></form>`;
  dlg.returnValue='';dlg.onclose=()=>{if(dlg.returnValue==='ok')cb()};dlg.showModal();
}
const ph=(t,s,a='')=>`<div class="ph"><div><h1 tabindex="-1">${t}</h1><p>${s}</p></div><div>${a}</div></div>`;
const stat=(l,v,i,c='')=>`<div class="stat ${c}"><div class="sl">${ic(i)}${l}</div><div class="sv">${v}</div></div>`;
const dr=(a,b)=>`<div class="tool"><label class="f">Dari tanggal<input type="date" id="${a}" value="${iso(-30)}"></label><label class="f">Sampai tanggal<input type="date" id="${b}" value="${iso(0)}"></label></div><p class="err" id="de" role="alert"></p>`;
const inv=(el,b)=>b?el.setAttribute('aria-invalid','true'):el.removeAttribute('aria-invalid');

/* ---------- shared cart (dipakai penjualan.js dan stok-masuk.js) ---------- */
/* J=true: penjualan (POST /penjualan). J=false: stok masuk (POST /pembelian). */
function cartPage(m,J){
  const cart=[];let q='',P=[],ready=false,busy=false;
  const prod=id=>P.find(p=>p.id===id);
  m.innerHTML=ph(J?'Penjualan / Kasir':'Stok Masuk',J?'Catat barang yang terjual. Stok berkurang otomatis setelah disimpan.':'Catat barang yang dibeli dari pemasok. Stok bertambah setelah disimpan.')
   +`<div class="split"><section class="card"><h2>1. Pilih barang</h2><div class="inw">${ic('search')}<input id="q" type="search" placeholder="Cari nama barang" autocomplete="off" aria-label="Cari nama barang"></div><div class="plist" id="pl"></div></section><section class="card cart"><h2>2. ${J?'Keranjang penjualan':'Barang yang masuk'}</h2><div id="cl"></div><label class="f">Catatan (opsional)<input id="nt" maxlength="120" placeholder="${J?'Contoh: Bu Ani':'Contoh: Pasar Induk'}"></label><div class="sum" id="sm"></div><button class="btn p l" id="ok"></button></section></div>`;
  const pl=()=>{
    if(!ready){$('#pl').innerHTML='<p class="empty" role="status">Memuat barang…</p>';return}
    $('#pl').innerHTML=P.filter(p=>p.n.toLowerCase().includes(q.toLowerCase())).map(p=>`<button class="pi" data-id="${p.id}" ${J&&p.s<=0?'disabled':''}><span><b>${esc(p.n)}</b><small>Stok ${p.s} · ${J?rp(p.j):'beli '+rp(p.b)}</small></span>${J&&p.s<=0?'<span class="bd habis"><i></i>Habis</span>':ic('plus')}</button>`).join('')||'<p class="empty">Barang tidak ditemukan.</p>'};
  const rows=()=>{$('#cl').innerHTML=cart.map((r,i)=>{const p=prod(r.id);return`<div class="cr" data-i="${i}" id="cr${r.id}"><div class="cn"><b>${esc(p.n)}</b><small>Stok sekarang: ${p.s}</small></div><div class="qt"><button class="btn s" data-a="-" aria-label="Kurangi jumlah">−</button><input type="number" min="1" step="1" inputmode="numeric" data-f="q" value="${r.q}" aria-label="Jumlah ${esc(p.n)}"><button class="btn s" data-a="+" aria-label="Tambah jumlah">+</button></div>${J?`<div class="pr">${rp(p.j)}<br><span class="mu">per unit</span></div>`:`<label class="pr">Harga beli<input type="number" min="0" step="any" inputmode="decimal" data-f="pr" value="${r.pr}"></label>`}<div class="st" data-st></div><button class="btn g ic" data-a="x" aria-label="Hapus ${esc(p.n)}">${ic('x')}</button><div class="err" data-er role="alert"></div></div>`}).join('')||`<p class="empty">Belum ada barang. Pilih barang dari daftar di sebelah ${innerWidth<=1000?'atas':'kiri'}.</p>`;upd()};
  const upd=()=>{let tot=0,lb=0,bad=false;
    cart.forEach((r,i)=>{const p=prod(r.id),el=$(`[data-i="${i}"]`);let e='';
      if(!(r.q>=1)||!Number.isInteger(r.q))e='Jumlah minimal 1 dan harus bilangan bulat.';
      else if(J&&r.q>p.s)e=`Stok ${esc(p.n)} hanya ${p.s}. Kurangi jumlahnya.`;
      else if(!J&&!(r.pr>=0))e='Harga beli tidak boleh kosong atau negatif.';
      else if(!J&&r.pr>9999999999.99)e='Harga beli terlalu besar.';
      el.querySelector('[data-er]').textContent=e;inv(el.querySelector('[data-f=q]'),!!e);
      if(e)bad=true;const pr=J?p.j:r.pr,sub=(r.q||0)*(pr||0);el.querySelector('[data-st]').textContent='Subtotal '+rp(sub);tot+=sub;if(J)lb+=(r.q||0)*(p.j-p.b)});
    $('#sm').innerHTML=`<div><span>Jumlah barang</span><b>${cart.length} jenis</b></div>${J?`<div><span>Perkiraan keuntungan kotor</span><b>${rp(lb)}</b></div>`:''}<div class="big"><span>Total</span><span>${rp(tot)}</span></div>`;
    $('#ok').disabled=busy||!cart.length||bad;$('#ok').textContent=J?'Simpan penjualan':'Simpan stok masuk'};
  const load=async()=>{
    try{P=(await api('/barang')).map(mapP).sort((a,b)=>a.n.localeCompare(b.n));ready=true;pl();rows()}
    catch(e){if(e.status===401)return;const el=$('#pl');el.innerHTML='<div class="empty" role="alert"></div>';showErr(el.firstElementChild,e,load,false)}
  };
  pl();rows();load();
  $('#q').oninput=e=>{q=e.target.value;pl()};
  $('#pl').onclick=e=>{const b=e.target.closest('.pi');if(!b)return;const id=+b.dataset.id,p=prod(id),ex=cart.find(r=>r.id===id);
    if(ex){const el=$('#cr'+id);el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');toast(`${p.n} sudah ada di daftar. Ubah jumlahnya di sana.`,'err');return}
    cart.push({id,q:1,pr:p.b});rows()};
  $('#cl').oninput=e=>{const i=+e.target.closest('.cr').dataset.i,f=e.target.dataset.f;if(f)cart[i][f]=e.target.value===''?NaN:+e.target.value;upd()};
  $('#cl').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.closest('.cr').dataset.i,r=cart[i],a=b.dataset.a;
    if(a==='x')cart.splice(i,1);else if(a==='+')r.q=(r.q||0)+1;else r.q=Math.max(1,(r.q||1)-1);rows()};
  $('#ok').onclick=async()=>{
    if(busy)return;busy=true;const b=$('#ok');b.classList.add('load');upd();
    const catatan=$('#nt').value.trim()||null;
    const items=cart.map(r=>J?{id_barang:r.id,jumlah:r.q}:{id_barang:r.id,jumlah:r.q,harga_satuan:r.pr});
    try{
      const d=await api(J?'/penjualan':'/pembelian',{method:'POST',body:{items,catatan}});
      toast(J?`Penjualan tersimpan: ${rp(d.total)}, keuntungan kotor ${rp(d.keuntungan_kotor)}.`:`Stok masuk tersimpan: ${rp(d.total)}. Harga beli rata-rata diperbarui.`);
      cart.length=0;$('#nt').value='';
      await load();renderNav();
    }catch(e){
      oops(e);
      if(e.status===409||e.status===404)await load(); // stok/barang berubah: muat ulang daftar
    }finally{busy=false;b.classList.remove('load');upd()}
  };
}

/* ---------- sidebar navigation ---------- */
const NAV=[['Harian',[['dashboard','Buku Kas','book','dashboard.html'],['kasir','Penjualan / Kasir','cart','penjualan.html'],['pengeluaran','Pengeluaran','wallet','pengeluaran.html']]],['Stok',[['barang','Data Barang','box','index.html'],['masuk','Stok Masuk','download','stok-masuk.html'],['restok','Perlu Restok','alert','stok-menipis.html'],['opname','Stok Opname','check','stok-opname.html'],['rstok','Riwayat Stok','list','riwayat-stok.html']]],['Laporan',[['riwayat','Riwayat Transaksi','clock','riwayat.html'],['laporan','Laporan Keuangan','chart','laporan-keuangan.html'],['backup','Backup Data','db','backup.html']]]];
let LOW=0;
function drawNav(){
  const sb=$('#sb');if(!sb)return;const cur=document.body.dataset.page,n=LOW;
  sb.innerHTML=`<div class="br"><div class="mk">${ic('store')}</div><div><b>WarungDB</b><small>Manajemen warung</small></div></div>`+NAV.map(g=>`<h3>${g[0]}</h3>`+g[1].map(([k,t,i,f])=>`<a href="${f}" class="${k===cur?'on':''}" ${k===cur?'aria-current="page"':''}>${ic(i)}${t}${k==='restok'&&n?`<span class="bg" aria-label="${n} barang">${n}</span>`:''}</a>`).join('')).join('')+`<a href="/login.html" class="out" id="lo">${ic('out')}Keluar</a>`;
  $('#lo').onclick=async e=>{
    e.preventDefault();
    try{const r=await req('/auth/logout',{method:'POST'});if(!r.ok)throw new Error()}
    catch(x){if(!x||x.status!==401)toast('Gagal keluar. Coba lagi.','err');return}
    location.href='/login.html';
  };
}
/* Gambar sidebar, lalu ambil jumlah barang stok menipis untuk lencana "Perlu Restok". */
function renderNav(){
  drawNav();
  api('/stok-menipis').then(r=>{const n=Array.isArray(r)?r.length:0;if(n!==LOW){LOW=n;drawNav()}}).catch(()=>{});
}
renderNav();
$('#mb')?.addEventListener('click',()=>$('#sb').classList.toggle('open'));
addEventListener('load',()=>$('h1')?.focus({preventScroll:true}));