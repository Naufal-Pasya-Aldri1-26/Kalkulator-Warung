'use strict';
(m=>{
  m.innerHTML=ph('Riwayat Transaksi','Daftar semua penjualan dan pembelian barang. Hanya untuk dilihat.')+`<div id="rx">${loading('Memuat transaksi…')}</div>`;
  /* GET /riwayat-transaksi mengembalikan satu baris per detail barang; kelompokkan per id_transaksi. */
  const group=rows=>{
    const g=new Map();
    rows.forEach(r=>{
      let t=g.get(r.id_transaksi);
      if(!t){t={id:r.id_transaksi,d:dt(r.tanggal_transaksi),type:r.jenis_transaksi==='PENJUALAN'?'jual':'beli',note:r.catatan||'',total:Number(r.total_transaksi)||0,laba:0,items:[]};g.set(r.id_transaksi,t)}
      if(r.id_detail!=null){const k=Number(r.keuntungan_kotor)||0;t.items.push({n:r.nama_barang,q:Number(r.jumlah),pr:Number(r.harga_satuan),sub:Number(r.subtotal),k});if(t.type==='jual')t.laba+=k}
    });
    return [...g.values()];
  };
  const draw=r=>{
    $('#rx').innerHTML=r.map((t,i)=>`<details class="tx" ${i<2?'open':''}><summary><span>${t.d?fd(t.d):'—'}</span><span class="bd ${t.type}"><i></i>${t.type==='jual'?'Penjualan':'Pembelian'}</span><span class="mu">${esc(t.note)||'Tanpa catatan'}</span><b>${rp(t.total)}</b><span class="${t.type==='jual'?'pos':'mu'}">${t.type==='jual'?'Laba '+rp(t.laba):'—'}</span></summary><div class="tw"><table class="t"><thead><tr><th>Barang</th><th class="n">Jumlah</th><th class="n">Harga satuan</th><th class="n">Subtotal</th>${t.type==='jual'?'<th class="n">Keuntungan kotor</th>':''}</tr></thead><tbody>${t.items.map(x=>`<tr><td class="nm">${esc(x.n)}</td><td class="n" data-l="Jumlah">${x.q}</td><td class="n" data-l="Harga satuan">${rp(x.pr)}</td><td class="n" data-l="Subtotal">${rp(x.sub)}</td>${t.type==='jual'?`<td class="n" data-l="Keuntungan">${rp(x.k)}</td>`:''}</tr>`).join('')}</tbody></table></div></details>`).join('')||'<div class="card empty">Belum ada transaksi.</div>';
  };
  const load=async()=>{
    try{draw(group(await api('/riwayat-transaksi')))}
    catch(e){showErr($('#rx'),e,load)}
  };
  load();
})($('#main'));
