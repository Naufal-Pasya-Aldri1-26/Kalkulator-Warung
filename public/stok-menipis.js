'use strict';
(m=>{
  m.innerHTML=ph('Perlu Restok','Barang yang stoknya sudah mencapai batas minimum.','<span id="ha"></span>')+`<div id="sx">${loading()}</div>`;
  const load=async()=>{
    try{
      const r=(await api('/stok-menipis')).map(x=>({...mapP(x),sg:Number(x.rekomendasi_pembelian)})).sort((a,b)=>a.s-b.s);
      const es=r.reduce((a,p)=>a+p.sg*p.b,0);
      $('#ha').innerHTML=r.length?`<a class="btn p" href="stok-masuk.html">${ic('download')}Catat stok masuk</a>`:'';
      $('#sx').innerHTML=`<div class="stats">${stat('Barang perlu restok',r.length,'alert')}${stat('Barang habis',r.filter(p=>p.s<=0).length,'box',r.some(p=>p.s<=0)?'warn':'')}${stat('Perkiraan modal restok',rp(es),'wallet')}</div>`
       +(r.length?`<div class="tw"><table class="t"><thead><tr><th>Nama</th><th class="n">Stok</th><th class="n">Stok minimum</th><th class="n">Saran beli</th><th class="n">Perkiraan modal</th><th>Status stok</th></tr></thead><tbody>${r.map(p=>`<tr class="${p.s<=0?'lo':'mid'}"><td class="nm">${esc(p.n)}</td><td class="n" data-l="Stok">${p.s}</td><td class="n" data-l="Stok minimum">${p.m}</td><td class="n" data-l="Saran beli"><b>${p.sg}</b></td><td class="n" data-l="Perkiraan modal">${rp(p.sg*p.b)}</td><td data-l="Status">${bd(p)}</td></tr>`).join('')}</tbody></table></div>`:`<div class="card empty"><b>Semua stok aman.</b><br>Tidak ada barang yang perlu dibeli saat ini.</div>`);
    }catch(e){showErr($('#sx'),e,load)}
  };
  load();
})($('#main'));
