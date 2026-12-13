'use strict';
function pform(p,done){
  const e=!!p,v=(k,d='')=>e?p[k]:d;
  dlg.onclose=null;
  dlg.innerHTML=`<form class="dc" novalidate><h2>${e?'Ubah barang':'Tambah barang'}</h2><label class="f">Nama barang<input name="n" maxlength="100" value="${e?esc(p.n):''}" autocomplete="off"></label><div class="g2"><label class="f">Harga beli (Rp)<input name="b" type="number" min="0" step="any" inputmode="decimal" value="${v('b')}"></label><label class="f">Harga jual (Rp)<input name="j" type="number" min="0" step="any" inputmode="decimal" value="${v('j')}"></label></div><div class="g2"><label class="f">Jumlah stok<input name="s" type="number" min="0" step="1" inputmode="numeric" value="${v('s')}"></label><label class="f">Stok minimum<input name="m" type="number" min="0" step="1" inputmode="numeric" value="${v('m',5)}"><small>Barang ditandai “Stok rendah” saat stok mencapai angka ini.</small></label></div><p class="err" id="fe" role="alert"></p><div class="da"><button type="button" class="btn s" id="cx">Batal</button><button class="btn p">${e?'Simpan perubahan':'Tambah barang'}</button></div></form>`;
  const f=dlg.firstElementChild,sb=$('.btn.p',f);$('#cx',f).onclick=()=>dlg.close();
  let busy=false;
  f.onsubmit=async ev=>{ev.preventDefault();if(busy)return;const d=Object.fromEntries(new FormData(f));let bad=[];
    $$('input',f).forEach(i=>i.removeAttribute('aria-invalid'));
    if(!d.n.trim()||d.n.trim().length>100)bad.push('n');['b','j','s','m'].forEach(k=>{if(d[k]===''||isNaN(+d[k])||+d[k]<0||((k==='s'||k==='m')&&!Number.isInteger(+d[k])))bad.push(k)});
    if(bad.length){bad.forEach(k=>$(`[name=${k}]`,f).setAttribute('aria-invalid',true));$('#fe').textContent='Periksa kolom yang ditandai merah. Nama wajib diisi; harga dan stok tidak boleh negatif; stok harus bilangan bulat.';$(`[name=${bad[0]}]`,f).focus();return}
    const o={nama_barang:d.n.trim(),harga_beli:+d.b,harga_jual:+d.j,stok:+d.s,stok_minimum:+d.m};
    $('#fe').textContent='';busy=true;sb.classList.add('load');sb.disabled=true;
    try{
      await api(e?`/barang/${p.id}`:'/barang',{method:e?'PUT':'POST',body:o});
      dlg.close();toast(e?`“${o.nama_barang}” diperbarui.`:`“${o.nama_barang}” ditambahkan.`);done();
    }catch(x){
      if(x.status===401)return;
      $('#fe').textContent=x.message;busy=false;sb.classList.remove('load');sb.disabled=false;
    }};
  dlg.showModal();$('[name=n]',f).focus();
}
(m=>{
  let q='',f='semua',so='baru',P=[],ready=false;
  const SO={baru:['Terbaru ditambahkan',(a,b)=>b.id-a.id],lama:['Terlama ditambahkan',(a,b)=>a.id-b.id],az:['Nama A–Z',(a,b)=>a.n.localeCompare(b.n)],za:['Nama Z–A',(a,b)=>b.n.localeCompare(a.n)],s1:['Stok paling sedikit',(a,b)=>a.s-b.s],s2:['Stok paling banyak',(a,b)=>b.s-a.s],j1:['Harga jual termurah',(a,b)=>a.j-b.j],j2:['Harga jual termahal',(a,b)=>b.j-a.j],lb:['Laba per barang terbesar',(a,b)=>(b.j-b.b)-(a.j-a.b)]};
  m.innerHTML=ph('Data Barang','Kelola persediaan, harga beli, dan nilai modal barang warung.',`<button class="btn p" id="add">${ic('plus')}Tambah barang</button>`)
   +`<div class="stats" id="bs"></div><section class="card"><div class="tool"><label class="f grow">Cari nama barang<span class="inw">${ic('search')}<input id="q" type="search" placeholder="Contoh: beras, minyak, mi instan" autocomplete="off"></span></label><label class="f">Urutkan daftar<select id="so">${Object.entries(SO).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select></label><button class="btn s" id="rs">Atur ulang</button></div><div class="seg" id="sg" role="group" aria-label="Filter kondisi stok"></div><p class="cnt" id="ct" aria-live="polite"></p><div class="tw"><table class="t"><thead><tr><th>Nama</th><th class="n">Harga beli</th><th class="n">Harga jual</th><th class="n">Stok</th><th class="n">Stok minimum</th><th>Status stok</th><th></th></tr></thead><tbody id="tb"></tbody></table></div></section>`;
  const draw=()=>{
    if(!ready){$('#ct').textContent='';$('#tb').innerHTML='<tr><td colspan="7" class="empty" role="status">Memuat data…</td></tr>';return}
    const cnt=k=>P.filter(p=>k==='semua'||stt(p)===k).length;
    $('#bs').innerHTML=stat('Total jenis barang',P.length,'box')+stat('Total modal stok',rp(P.reduce((a,p)=>a+p.s*p.b,0)),'wallet')+stat('Potensi laba seluruh stok',rp(P.reduce((a,p)=>a+p.s*(p.j-p.b),0)),'chart');
    $('#sg').innerHTML=[['semua','Semua'],['aman','Aman'],['rendah','Stok rendah'],['habis','Habis']].map(([k,t])=>`<button data-k="${k}" aria-pressed="${f===k}">${t} (${cnt(k)})</button>`).join('');
    const r=P.filter(p=>p.n.toLowerCase().includes(q.toLowerCase())&&(f==='semua'||stt(p)===f)).sort(SO[so][1]);
    $('#ct').textContent=`Menampilkan ${r.length} dari ${P.length} barang`;
    $('#tb').innerHTML=r.map(p=>`<tr class="${stt(p)==='aman'?'':stt(p)==='habis'?'lo':'mid'}"><td class="nm" data-l="Nama">${esc(p.n)}</td><td class="n" data-l="Harga beli">${rp(p.b)}</td><td class="n" data-l="Harga jual">${rp(p.j)}</td><td class="n" data-l="Stok">${p.s}</td><td class="n" data-l="Stok minimum">${p.m}</td><td data-l="Status">${bd(p)}</td><td class="ac"><button class="btn s" data-a="e" data-id="${p.id}" aria-label="Ubah ${esc(p.n)}">Ubah</button><button class="btn dg" data-a="d" data-id="${p.id}" aria-label="Hapus ${esc(p.n)}">Hapus</button></td></tr>`).join('')||`<tr><td colspan="7" class="empty">${P.length?'Tidak ada barang yang cocok. Coba kata lain atau tekan “Atur ulang”.':'Belum ada barang. Tekan “Tambah barang” untuk memulai.'}</td></tr>`;
  };
  const load=async()=>{
    try{P=(await api('/barang')).map(mapP);ready=true;draw()}
    catch(e){if(e.status===401)return;$('#tb').innerHTML='<tr><td colspan="7" class="empty" id="te" role="alert"></td></tr>';showErr($('#te'),e,load,false)}
  };
  const refresh=()=>{load();renderNav()};
  $('#q').oninput=e=>{q=e.target.value;draw()};$('#so').onchange=e=>{so=e.target.value;draw()};
  $('#sg').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k){f=k;draw()}};
  $('#rs').onclick=()=>{q='';f='semua';so='baru';$('#q').value='';$('#so').value='baru';draw()};
  $('#add').onclick=()=>pform(null,refresh);
  $('#tb').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;const p=P.find(x=>x.id===+b.dataset.id);if(!p)return;
    if(b.dataset.a==='e')pform(p,refresh);
    else ask('Hapus barang ini?',`<b>${esc(p.n)}</b> akan dihapus dari daftar. Tindakan ini tidak dapat dibatalkan.`,'Ya, hapus',async()=>{
      try{await api(`/barang/${p.id}`,{method:'DELETE'});toast(`“${p.n}” dihapus.`);refresh()}
      catch(x){oops(x);if(x.status===404)refresh()}   // 409: barang sudah dipakai di transaksi → pesan server ditampilkan
    },true)};
  draw();load();
})($('#main'));
