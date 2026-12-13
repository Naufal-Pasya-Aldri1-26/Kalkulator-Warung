'use strict';
(m=>{
  m.innerHTML=ph('Riwayat Stok','Catatan setiap perubahan stok: pembelian, penjualan, dan stok opname.')+`<section class="card">${dr('fa','fb')}<p class="cnt" id="ct" aria-live="polite"></p><div class="tw"><table class="t"><thead><tr><th>Tanggal</th><th>Barang</th><th>Jenis</th><th class="n">Perubahan</th><th>Keterangan</th></tr></thead><tbody id="tb"></tbody></table></div></section>`;
  const KL={PEMBELIAN:'beli',PENJUALAN:'jual',STOK_OPNAME:'opname'},KT={beli:'Pembelian',jual:'Penjualan',opname:'Stok opname'};
  let tok=0;
  const draw=async()=>{const a=$('#fa').value,b=$('#fb').value;
    if(!a||!b||a>b){$('#de').textContent='Tanggal awal harus sebelum atau sama dengan tanggal akhir.';return}$('#de').textContent='';
    const my=++tok;$('#ct').textContent='Memuat data…';$('#tb').innerHTML='<tr><td colspan="5" class="empty" role="status">Memuat data…</td></tr>';
    try{
      const r=(await api(`/api/riwayat-stok?mulai=${encodeURIComponent(a)}&akhir=${encodeURIComponent(b)}`)).map(x=>{
        const k=KL[x.jenis_perubahan]||'opname';
        const note=x.keterangan||(k==='opname'&&x.stok_sebelum!=null?`Stok opname: ${x.stok_sebelum} → ${x.stok_sesudah}`:'');
        return{d:dt(x.tanggal_perubahan),n:x.nama_barang,k,q:Number(x.perubahan),note};
      });
      if(my!==tok)return;
      $('#ct').textContent=`Menampilkan ${r.length} catatan${r.length>=500?' terbaru (maksimum 500)':''}`;
      $('#tb').innerHTML=r.map(x=>`<tr><td data-l="Tanggal">${x.d?fd(x.d):'—'}</td><td class="nm">${esc(x.n)}</td><td data-l="Jenis"><span class="bd ${x.k}"><i></i>${KT[x.k]}</span></td><td class="n" data-l="Perubahan"><b class="${x.q>0?'pos':x.q<0?'min':'mu'}">${x.q>0?'+':x.q<0?'−':''}${Math.abs(x.q)}</b></td><td data-l="Keterangan">${esc(x.note)||'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Tidak ada perubahan stok pada rentang ini.</td></tr>';
    }catch(e){
      if(my!==tok||e.status===401)return;
      $('#ct').textContent='';
      if(e.status===400){$('#de').textContent=e.message;$('#tb').innerHTML='';return}
      $('#tb').innerHTML='<tr><td colspan="5" class="empty" id="te" role="alert"></td></tr>';showErr($('#te'),e,draw,false);
    }
  };
  $('#fa').onchange=$('#fb').onchange=draw;draw();
})($('#main'));
