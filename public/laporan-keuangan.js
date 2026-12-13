'use strict';
(m=>{
  m.innerHTML=ph('Laporan Keuangan','Pilih rentang tanggal untuk melihat ringkasan keuangan.')+`<section class="card">${dr('fa','fb')}</section><div id="lr"></div>`;
  let tok=0;
  const th='<th class="n">Pembelian</th><th class="n">Penjualan</th><th class="n">Keuntungan kotor</th><th class="n">Pengeluaran</th><th class="n">Keuntungan bersih</th>';
  const cells=r=>`<td class="n" data-l="Pembelian">${rp(r.pembelian)}</td><td class="n" data-l="Penjualan">${rp(r.penjualan)}</td><td class="n" data-l="Keuntungan kotor">${rp(r.laba_kotor)}</td><td class="n" data-l="Pengeluaran">${rp(r.pengeluaran)}</td><td class="n ${r.laba_bersih<0?'neg':''}" data-l="Keuntungan bersih"><b>${rp(r.laba_bersih)}</b></td>`;
  const draw=async()=>{
    const a=$('#fa').value,b=$('#fb').value,er=$('#de');
    if(!a||!b||a>b){er.textContent='Tanggal awal harus sebelum atau sama dengan tanggal akhir.';return}er.textContent='';
    const my=++tok;$('#lr').innerHTML=loading('Memuat laporan…');
    try{
      const d=await api(`/api/laporan-keuangan?mulai=${encodeURIComponent(a)}&akhir=${encodeURIComponent(b)}`);
      if(my!==tok)return;
      const T=d.ringkasan,harian=[...d.harian].reverse(),bulanan=[...d.bulanan].reverse(),top=d.barang_teratas;
      $('#lr').innerHTML=`<div class="stats">${stat('Total penjualan',rp(T.total_penjualan),'cart')}${stat('Pembelian stok',rp(T.total_pembelian),'download')}${stat('Keuntungan kotor',rp(T.laba_kotor),'chart')}${stat('Pengeluaran operasional',rp(T.total_pengeluaran),'wallet')}${stat('Keuntungan bersih',`<span class="${T.laba_bersih<0?'neg':''}">${rp(T.laba_bersih)}</span>`,'check')}${stat('Jumlah transaksi',T.jumlah_penjualan+T.jumlah_pembelian,'list')}</div>
      <section class="card"><h2>Rincian harian</h2><div class="tw"><table class="t"><thead><tr><th>Tanggal</th>${th}</tr></thead><tbody>${harian.map(x=>`<tr><td class="nm">${fd(x.tanggal)}</td>${cells(x)}</tr>`).join('')||'<tr><td colspan="6" class="empty">Tidak ada data pada rentang ini.</td></tr>'}</tbody></table></div></section>
      <section class="card"><h2>Rekap bulanan</h2><div class="tw"><table class="t"><thead><tr><th>Bulan</th>${th}</tr></thead><tbody>${bulanan.map(x=>`<tr><td class="nm">${new Date(x.bulan+'-01T00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</td>${cells(x)}</tr>`).join('')||'<tr><td colspan="6" class="empty">Tidak ada data pada rentang ini.</td></tr>'}</tbody></table></div></section>
      <section class="card"><h2>10 barang dengan keuntungan kotor terbesar</h2><div class="tw"><table class="t"><thead><tr><th>Barang</th><th class="n">Terjual</th><th class="n">Penjualan</th><th class="n">Keuntungan kotor</th></tr></thead><tbody>${top.map((o,i)=>`<tr><td class="nm">${i+1}. ${esc(o.nama_barang)}</td><td class="n" data-l="Terjual">${o.jumlah_terjual}</td><td class="n" data-l="Penjualan">${rp(o.omzet)}</td><td class="n pos" data-l="Keuntungan kotor">${rp(o.laba_kotor)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Belum ada penjualan pada rentang ini.</td></tr>'}</tbody></table></div></section>`;
    }catch(e){
      if(my!==tok||e.status===401)return;
      if(e.status===400){er.textContent=e.message;$('#lr').innerHTML='';return}
      showErr($('#lr'),e,draw);
    }
  };
  $('#fa').onchange=$('#fb').onchange=draw;draw();
})($('#main'));
