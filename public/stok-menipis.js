(() => {
    const $ = id => document.getElementById(id);
    const daftar = $("daftar-barang");
    const pesan = $("pesan");
    const tombol = $("muat-ulang");
    const rupiah = value => new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 2
    }).format(Number(value) || 0);

    async function loadData() {
        tombol.disabled = true;
        pesan.textContent = "Memuat data stok...";
        try {
            const response = await fetch("/stok-menipis");
            const text = await response.text();
            let data;
            try { data = text ? JSON.parse(text) : {}; }
            catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
            if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
            if (!Array.isArray(data)) throw new Error("Format data stok tidak sesuai.");

            daftar.replaceChildren();
            let totalModal = 0;
            let habis = 0;
            for (const item of data) {
                const rekomendasi = Number(item.rekomendasi_pembelian) || 0;
                const modal = rekomendasi * Number(item.harga_beli || 0);
                totalModal += modal;
                if (Number(item.stok) <= 0) habis++;
                const tr = document.createElement("tr");
                const stokHabis = Number(item.stok) <= 0;
                tr.classList.add(stokHabis ? "row-out-of-stock" : "row-low-stock");
                const values = [
                    item.nama_barang,
                    item.stok,
                    item.stok_minimum
                ];
                for (const value of values) {
                    const td = document.createElement("td");
                    td.textContent = String(value ?? "—");
                    tr.appendChild(td);
                }

                const statusCell = document.createElement("td");
                const statusBadge = document.createElement("span");
                statusBadge.className = `status-pill ${stokHabis ? "status-out" : "status-low"}`;
                statusBadge.textContent = stokHabis ? "Habis" : "Stok rendah";
                statusCell.appendChild(statusBadge);
                tr.appendChild(statusCell);

                for (const value of [
                    rekomendasi,
                    rupiah(item.harga_beli),
                    rupiah(modal)
                ]) {
                    const td = document.createElement("td");
                    td.textContent = String(value ?? "—");
                    tr.appendChild(td);
                }
                daftar.appendChild(tr);
            }
            if (data.length === 0) {
                const tr = document.createElement("tr");
                const td = document.createElement("td");
                td.colSpan = 7;
                td.textContent = "Tidak ada barang yang mencapai batas stok minimum.";
                tr.appendChild(td);
                daftar.appendChild(tr);
            }
            $("jumlah-barang").textContent = data.length;
            $("jumlah-habis").textContent = habis;
            $("total-rekomendasi").textContent = rupiah(totalModal);
            pesan.textContent = "Data stok berhasil dimuat.";
        } catch (error) {
            daftar.replaceChildren();
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 7;
            td.textContent = `Data stok gagal dimuat: ${error.message}`;
            tr.appendChild(td);
            daftar.appendChild(tr);
            pesan.textContent = error.message;
        } finally {
            tombol.disabled = false;
        }
    }

    tombol.addEventListener("click", loadData);
    loadData();
})();
