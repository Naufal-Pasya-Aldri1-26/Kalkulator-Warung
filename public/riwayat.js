(() => {
    const $ = id => document.getElementById(id);
    const daftar = $("daftar-riwayat");
    const pesan = $("pesan");
    const tombol = $("muat-ulang");
    const rupiah = value => new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 2
    }).format(Number(value) || 0);

    async function loadRiwayat() {
        tombol.disabled = true;
        pesan.textContent = "Memuat riwayat...";
        try {
            const response = await fetch("/riwayat-transaksi");
            const text = await response.text();
            let data;
            try { data = text ? JSON.parse(text) : {}; }
            catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
            if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
            if (!Array.isArray(data)) throw new Error("Format riwayat transaksi tidak sesuai.");

            daftar.replaceChildren();
            if (data.length === 0) {
                const tr = document.createElement("tr");
                const td = document.createElement("td");
                td.colSpan = 10;
                td.textContent = "Belum ada transaksi yang tercatat.";
                tr.appendChild(td);
                daftar.appendChild(tr);
            } else {
                for (const row of data) {
                    const tr = document.createElement("tr");
                    const date = row.tanggal_transaksi
                        ? new Date(String(row.tanggal_transaksi).replace(" ", "T")).toLocaleString("id-ID")
                        : "—";
                    const values = [
                        row.id_transaksi,
                        date,
                        row.jenis_transaksi,
                        row.nama_barang || "—",
                        row.jumlah ?? "—",
                        row.harga_satuan == null ? "—" : rupiah(row.harga_satuan),
                        row.subtotal == null ? "—" : rupiah(row.subtotal),
                        row.keuntungan_kotor == null ? rupiah(0) : rupiah(row.keuntungan_kotor),
                        rupiah(row.total_transaksi),
                        row.catatan || "—"
                    ];
                    for (const value of values) {
                        const td = document.createElement("td");
                        td.textContent = String(value ?? "—");
                        tr.appendChild(td);
                    }
                    daftar.appendChild(tr);
                }
            }
            pesan.textContent = `Riwayat berhasil dimuat (${data.length} baris detail transaksi).`;
        } catch (error) {
            daftar.replaceChildren();
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 10;
            td.textContent = `Riwayat gagal dimuat: ${error.message}`;
            tr.appendChild(td);
            daftar.appendChild(tr);
            pesan.textContent = error.message;
        } finally {
            tombol.disabled = false;
        }
    }

    tombol.addEventListener("click", loadRiwayat);
    loadRiwayat();
})();
