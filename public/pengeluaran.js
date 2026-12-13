'use strict';
(m=>{
  let X=[],ready=false;
  m.innerHTML=ph('Pengeluaran Operasional','Catat biaya toko di luar pembelian barang dagangan.')
   +`<div class="stats" id="es"></div><div class="split"><section class="card"><h2>Catat pengeluaran</h2><form id="ef" novalidate style="display:grid;gap:16px"><fieldset style="border:0;padding:0;margin:0"><legend class="f" style="margin-bottom:8px">Jenis pengeluaran</legend><div class="chips">${CAT.map(c=>`<label class="chip"><input type="radio" name="c" value="${c}"><span>${c}</span></label>`).join('')}</div></fieldset><label class="f">Jumlah (Rp)<input name="a" type="number" min="1" step="any" inputmode="decimal"></label><label class="f">Catatan (opsional)<input name="t" maxlength="120" placeholder="Contoh: token listrik bulan ini"></label><p class="err" id="ee" role="alert"></p><button class="btn p l">Simpan pengeluaran</button></form></section><section class="card"><h2>Riwayat pengeluaran</h2><div class="tw"><table class="t"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Catatan</th><th class="n">Jumlah</th></tr></thead><tbody id="eb"></tbody></table></div></section></div>`;
  const draw=()=>{
    if(!ready){$('#es').innerHTML='';$('#eb').innerHTML='<tr><td colspan="4" class="empty" role="status">Memuat data…</td></tr>';return}
    $('#es').innerHTML=stat('Total pengeluaran',rp(X.reduce((a,e)=>a+e.a,0)),'wallet')+stat('Jumlah catatan',X.length,'list');
    $('#eb').innerHTML=X.map(e=>`<tr><td data-l="Tanggal">${e.d?fd(e.d):'—'}</td><td data-l="Jenis"><b>${esc(e.c)}</b></td><td data-l="Catatan">${esc(e.note)||'—'}</td><td class="n" data-l="Jumlah">${rp(e.a)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Belum ada pengeluaran yang dicatat.</td></tr>'};
  const load=async()=>{
    try{X=(await api('/pengeluaran')).map(r=>({d:dt(r.tanggal_pengeluaran),c:r.kategori,a:Number(r.jumlah),note:r.keterangan||''}));ready=true;draw()}
    catch(e){if(e.status===401)return;$('#eb').innerHTML='<tr><td colspan="4" class="empty" id="te" role="alert"></td></tr>';showErr($('#te'),e,load,false)}
  };
  let busy=false;
  $('#ef').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.target,d=Object.fromEntries(new FormData(f)),a=f.querySelector('[name=a]'),sb=f.querySelector('button.btn');a.removeAttribute('aria-invalid');
    if(!d.c){$('#ee').textContent='Pilih jenis pengeluaran terlebih dahulu.';return}
    if(!(+d.a>0)){a.setAttribute('aria-invalid',true);$('#ee').textContent='Isi jumlah pengeluaran lebih dari nol.';a.focus();return}
    $('#ee').textContent='';busy=true;sb.classList.add('load');sb.disabled=true;
    try{
      await api('/pengeluaran',{method:'POST',body:{kategori:d.c,keterangan:d.t.trim()||null,jumlah:+d.a}});
      f.reset();toast(`Pengeluaran ${d.c} sebesar ${rp(+d.a)} tersimpan.`);await load();
    }catch(x){if(x.status!==401)$('#ee').textContent=x.message}
    finally{busy=false;sb.classList.remove('load');sb.disabled=false}
  };
  draw();load();
})($('#main'));
