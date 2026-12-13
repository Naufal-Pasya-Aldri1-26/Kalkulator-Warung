'use strict';
const $=s=>document.querySelector(s);
const lb=$('#lb'),le=$('#le');
let busy=false;

$('#tg').onclick=e=>{const i=$('#pw'),sh=i.type==='password';i.type=sh?'text':'password';e.target.textContent=sh?'Sembunyikan':'Tampilkan';e.target.setAttribute('aria-pressed',sh)};

// Pengguna yang sudah masuk langsung diarahkan ke aplikasi.
fetch('/auth/session',{credentials:'same-origin',headers:{Accept:'application/json'}})
  .then(r=>r.ok?r.json():null)
  .then(d=>{if(d&&d.authenticated)location.replace('/dashboard.html')})
  .catch(()=>{});

const MSG={
  400:'Isi nama pengguna dan kata sandi terlebih dahulu.',
  401:'Nama pengguna atau kata sandi tidak sesuai.'
};

$('#lf').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const u=$('#u'),p=$('#pw');u.removeAttribute('aria-invalid');p.removeAttribute('aria-invalid');
  if(!u.value.trim()||!p.value){const b=u.value.trim()?p:u;le.textContent=MSG[400];b.setAttribute('aria-invalid','true');b.focus();return}
  le.textContent='';busy=true;lb.classList.add('load');lb.textContent='Memeriksa…';
  try{
    const r=await fetch('/auth/login',{
      method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({username:u.value.trim(),password:p.value})
    });
    let d=null;try{d=await r.json()}catch(x){}
    if(r.ok){location.href='/dashboard.html';return}
    le.textContent=MSG[r.status]||(d&&d.error)||`Login gagal (${r.status}). Coba lagi.`;
    if(r.status===401){p.value='';p.setAttribute('aria-invalid','true');p.focus()}
  }catch(x){
    le.textContent='Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.';
  }
  busy=false;lb.classList.remove('load');lb.textContent='Masuk';
};
$('#u').focus();
