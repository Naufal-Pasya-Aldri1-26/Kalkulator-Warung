'use strict';
(m=>{
  const cnt={};let q='',P=[],ready=false,busy=false;
  m.innerHTML=ph('Stok Opname','Hitung stok di rak, lalu isi jumlah sebenarnya. Kosongkan barang yang tidak dihitung.')
   +`<section class="card"><div class="tool"><label class="f grow">Cari nama barang<span class="inw">${ic('search')}<input id="q" type="search" placeholder="Cari nama barang" autocomplete="off"></span></label><button class="btn p" id="ok"></button></div><p class="err" id="oe" role="alert"></p><div class="tw" style="margin-top:16px"><table class="t"><thead><tr><th>Nama</th><th class="n">Stok di sistem</th><th class="n">Stok fisik</th><th class="n">Selisih</th></tr></thead><tbody id="tb"></tbody></table></div></section>`;
  const prod=id=>P.find(p=>p.id===id);
  const df=p=>{const v=cnt[p.id];return v===undefined||v===''?null:+v-p.s};
  const dtxt=(d,v)=>d===null?'':isNaN(d)||+v<0||!Number.isInteger(+v)?'<span class="min">Tidak valid</span>':d===0?'<span class="mu">Sama</span>':d>0?`<span class="pos">+${d}</span>`:`<span class="min">−${-d}</span>`;
  const sum2=()=>{const e=P.filter(p=>cnt[p.id]!==undefined&&cnt[p.id]!==''),bad=e.some(p=>!(+cnt[p.id]>=0)||!Number.isInteger(+cnt[p.id])),many=e.length>250;
    $('#ok').disabled=busy||!e.length||bad||many;$('#ok').textContent=e.length?`Konfirmasi stok opname (${e.length} barang)`:'Konfirmasi stok opname';
    $('#oe').textContent=bad?'Ada jumlah yang tidak valid. Isi bilangan bulat 0 atau lebih.':many?'Maksimal 250 barang untuk sekali konfirmasi. Kosongkan sebagian isian lalu konfirmasi bertahap.':'';return e};
  const draw=()=>{
    if(!ready){$('#tb').innerHTML='<tr><td colspan="4" class="empty" role="status">Memuat data…</td></tr>';sum2();return}
    $('#tb').innerHTML=P.filter(p=>p.n.toLowerCase().includes(q.toLowerCase())).map(p=>`<tr><td class="nm">${esc(p.n)}</td><td class="n" data-l="Stok di sistem">${p.s}</td><td class="n" data-l="Stok fisik"><input type="number" min="0" step="1" inputmode="numeric" data-id="${p.id}" value="${cnt[p.id]??''}" aria-label="Stok fisik ${esc(p.n)}"></td><td class="n diff" data-l="Selisih" id="d${p.id}">${dtxt(df(p),cnt[p.id])}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Barang tidak ditemukan.</td></tr>';sum2()};
  const load=async()=>{
    try{P=(await api('/api/stok-opname/barang')).map(r=>({id:Number(r.id_barang),n:r.nama_barang,s:Number(r.stok),m:Number(r.stok_minimum)}));ready=true;draw()}
    catch(e){if(e.status===401)return;$('#tb').innerHTML='<tr><td colspan="4" class="empty" id="te" role="alert"></td></tr>';showErr($('#te'),e,load,false)}
  };
  $('#q').oninput=e=>{q=e.target.value;draw()};
  $('#tb').oninput=e=>{const id=+e.target.dataset.id,p=prod(id);if(!p)return;cnt[id]=e.target.value;inv(e.target,!(e.target.value===''||(+e.target.value>=0&&Number.isInteger(+e.target.value))));$('#d'+id).innerHTML=dtxt(df(p),cnt[id]);sum2()};
  $('#ok').onclick=()=>{const e=sum2(),ch=e.filter(p=>+cnt[p.id]!==p.s).length;if(!e.length||busy)return;
    ask('Ganti stok sistem dengan hasil hitungan?',`Stok sistem untuk <b>${e.length} barang</b> akan diganti dengan jumlah fisik yang Anda isi (${ch} barang berubah). Barang yang dikosongkan tidak berubah.`,'Ya, konfirmasi',async()=>{
      busy=true;$('#ok').classList.add('load');sum2();
      try{
        const d=await api('/api/stok-opname',{method:'POST',body:{items:e.map(p=>({id_barang:p.id,stok_fisik:+cnt[p.id]}))}});
        e.forEach(p=>delete cnt[p.id]);
        toast(`Stok opname dikonfirmasi: ${d.jumlah_diperiksa} barang diperiksa, ${d.jumlah_barang_berubah} berubah.`);
        await load();renderNav();
      }catch(x){oops(x);if(x.status===404)await load()}
      finally{busy=false;$('#ok').classList.remove('load');sum2()}
    })};
  draw();load();
})($('#main'));
