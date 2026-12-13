'use strict';
(m=>{
  m.innerHTML=ph('Buku Kas','Ringkasan toko Anda.')+`<div id="dc">${loading()}</div>`;
  const col=(h,r)=>`<section class="card"><h2>${h}</h2><dl class="kv">${[['Pembelian stok',r.beli],['Total penjualan',r.jual],['Keuntungan kotor',r.lk],['Pengeluaran operasional',r.ex]].map(([k,v])=>`<div><dt>${k}</dt><dd>${rp(v)}</dd></div>`).join('')}<div class="tot"><dt>Keuntungan bersih</dt><dd class="${r.ln<0?'neg':''}">${rp(r.ln)}</dd></div></dl></section>`;
  const load=async()=>{
    try{
      const d=await api('/dashboard'),n=Number,P=d.persediaan,T=d.transaksi,K=d.keuntungan,E=d.pengeluaran;
      const D={beli:n(T.pembelian_hari_ini),jual:n(T.penjualan_hari_ini),lk:n(K.keuntungan_kotor_hari_ini),ex:n(E.pengeluaran_hari_ini),ln:n(K.keuntungan_bersih_hari_ini)};
      const M={beli:n(T.pembelian_bulan_ini),jual:n(T.penjualan_bulan_ini),lk:n(K.keuntungan_kotor_bulan_ini),ex:n(E.pengeluaran_bulan_ini),ln:n(K.keuntungan_bersih_bulan_ini)};
      const lw=n(P.jumlah_barang_stok_rendah);
      $('#dc').innerHTML=(lw?`<a class="alert" href="stok-menipis.html">${ic('alert')}<span><b>${lw} barang perlu dibeli lagi.</b> Lihat daftar restok</span></a>`:'')
        +`<div class="stats">${stat('Jenis barang',n(P.jumlah_jenis_barang).toLocaleString('id-ID'),'box')}${stat('Total unit stok',n(P.total_unit_stok).toLocaleString('id-ID'),'list')}${stat('Modal tertanam di stok',rp(n(P.nilai_modal_persediaan)),'wallet')}${stat('Barang stok menipis',lw,'alert',lw?'warn':'')}</div><div class="two">${col('Hari ini',D)}${col('Bulan ini',M)}</div>`;
    }catch(e){showErr($('#dc'),e,load)}
  };
  load();
})($('#main'));
