(() => {
    const rupiah = value => new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2
    }).format(Number(value) || 0);

    const $ = id => document.getElementById(id);
    const formItem = $("form-item");
    const formPembelian = $("form-pembelian");
    const pilihBarang = $("barang-select");
    const jumlahInput = $("jumlah");
    const hargaInput = $("harga-satuan");
    const daftar = $("daftar-pembelian");
    const totalEl = $("total-pembelian");
    const pesan = $("pesan");
    const simpanButton = $("simpan-pembelian");

    let barang = [];
    let keranjang = [];

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            }
        });
        const text = await response.text();
        let data;
        try {
            data = text ? JSON.parse(text) : {};
        } catch {
            throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}). Periksa URL endpoint dan log server.`);
        }
        if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
        return data;
    }

    async function loadBarang() {
        pilihBarang.innerHTML = '<option value="">Memuat barang...</option>';
        try {
            barang = await request("/barang");
            pilihBarang.replaceChildren(new Option("Pilih barang", ""));
            for (const p of barang) {
                const option = new Option(`${p.nama_barang} (stok: ${p.stok})`, String(p.id_barang));
                pilihBarang.add(option);
            }
            if (barang.length === 0) pilihBarang.innerHTML = '<option value="">Belum ada barang</option>';
            syncHarga();
        } catch (error) {
            pilihBarang.innerHTML = '<option value="">Gagal memuat barang</option>';
            pesan.textContent = `Gagal memuat daftar barang: ${error.message}`;
        }
    }

    function syncHarga() {
        const p = barang.find(item => String(item.id_barang) === pilihBarang.value);
        if (p) hargaInput.value = p.harga_beli;
    }

    function renderKeranjang() {
        daftar.replaceChildren();
        if (keranjang.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 5;
            td.textContent = "Belum ada barang yang ditambahkan.";
            tr.appendChild(td);
            daftar.appendChild(tr);
        } else {
            for (const item of keranjang) {
                const tr = document.createElement("tr");
                const p = barang.find(product => Number(product.id_barang) === item.id_barang);
                for (const value of [p?.nama_barang || `Barang #${item.id_barang}`, item.jumlah, rupiah(item.harga_satuan), rupiah(item.jumlah * item.harga_satuan)]) {
                    const td = document.createElement("td");
                    td.textContent = value;
                    tr.appendChild(td);
                }
                const action = document.createElement("td");
                const del = document.createElement("button");
                del.type = "button";
                del.textContent = "Hapus";
                del.className = "danger";
                del.addEventListener("click", () => {
                    keranjang = keranjang.filter(row => row.id_barang !== item.id_barang);
                    renderKeranjang();
                });
                action.appendChild(del);
                tr.appendChild(action);
                daftar.appendChild(tr);
            }
        }
        totalEl.textContent = rupiah(keranjang.reduce((sum, item) => sum + item.jumlah * item.harga_satuan, 0));
        simpanButton.disabled = keranjang.length === 0;
    }

    pilihBarang.addEventListener("change", syncHarga);

    formItem.addEventListener("submit", event => {
        event.preventDefault();
        pesan.textContent = "";
        const id_barang = Number(pilihBarang.value);
        const jumlah = Number(jumlahInput.value);
        const harga_satuan = Number(hargaInput.value);
        const p = barang.find(item => Number(item.id_barang) === id_barang);

        if (!p) return void (pesan.textContent = "Pilih barang yang valid.");
        if (!Number.isInteger(jumlah) || jumlah <= 0) return void (pesan.textContent = "Jumlah harus berupa bilangan bulat lebih dari nol.");
        if (!Number.isFinite(harga_satuan) || harga_satuan < 0) return void (pesan.textContent = "Harga beli tidak valid.");

        const existing = keranjang.find(item => item.id_barang === id_barang);
        if (existing) {
            existing.jumlah += jumlah;
            existing.harga_satuan = harga_satuan;
        } else {
            keranjang.push({ id_barang, jumlah, harga_satuan });
        }
        renderKeranjang();
        formItem.reset();
        jumlahInput.value = "1";
        syncHarga();
    });

    formPembelian.addEventListener("submit", async event => {
        event.preventDefault();
        if (keranjang.length === 0) {
            pesan.textContent = "Tambahkan minimal satu barang sebelum menyimpan transaksi.";
            return;
        }
        const catatan = $("catatan").value.trim();
        simpanButton.disabled = true;
        pesan.textContent = "Menyimpan transaksi pembelian...";
        try {
            const result = await request("/pembelian", {
                method: "POST",
                body: JSON.stringify({ items: keranjang, catatan: catatan || null })
            });
            keranjang = [];
            formPembelian.reset();
            renderKeranjang();
            await loadBarang();
            pesan.textContent = `${result.message || "Pembelian berhasil disimpan."} Total: ${rupiah(result.total)}.`;
        } catch (error) {
            pesan.textContent = `Pembelian gagal: ${error.message}`;
        } finally {
            simpanButton.disabled = keranjang.length === 0;
        }
    });

    renderKeranjang();
    loadBarang();
})();
