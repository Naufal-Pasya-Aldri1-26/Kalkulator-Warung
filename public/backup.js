'use strict';
(m=>{
  m.innerHTML=ph('Backup Data','Simpan salinan data toko Anda agar aman bila komputer rusak atau hilang.')
   +`<section class="card bk"><h2>Buat salinan data</h2><p class="mu" style="margin:8px 0 16px">Lakukan backup secara berkala, misalnya seminggu sekali. Simpan filenya di tempat lain, seperti flashdisk atau penyimpanan online.</p><button class="btn p" id="bk">${ic('db')}Buat backup sekarang</button><p id="bm" role="status" style="margin-top:16px"></p></section>`;
  const msg=$('#bm');
  $('#bk').onclick=async e=>{
    const b=e.currentTarget;b.classList.add('load');b.disabled=true;b.textContent='Membuat backup…';msg.textContent='';
    try{
      const r=await req('/api/backup/download',{headers:{Accept:'application/json'}});
      if(!r.ok){let d=null;try{d=await r.json()}catch(x){}throw Object.assign(new Error((d&&d.error)||`Backup gagal dibuat (${r.status}).`),{status:r.status})}
      const blob=await r.blob();
      const cd=/filename="?([^";]+)"?/i.exec(r.headers.get('Content-Disposition')||'');
      const name=cd?cd[1]:`warungdb-backup-${iso(0)}.json`;
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      msg.innerHTML=`<span class="bd aman"><i></i>Backup berhasil</span> <span class="mu">File <b>${esc(name)}</b> sudah diunduh. Simpan di tempat yang aman.</span>`;
      toast('Backup berhasil diunduh.');
    }catch(x){
      if(x.status===401)return;
      msg.innerHTML=`<span class="bd habis"><i></i>Backup gagal</span> <span class="mu">${esc(x.message)}</span>`;
      toast(x.message,'err');
    }finally{b.classList.remove('load');b.disabled=false;b.innerHTML=ic('db')+'Buat backup sekarang'}
  };
})($('#main'));
