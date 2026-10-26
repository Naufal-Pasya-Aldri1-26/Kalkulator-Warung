(() => {
    const $ = id => document.getElementById(id);
    const pesan = $("pesan");
    const tombol = $("muat-ulang");
    const rupiah = value => new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 2
    }).format(Number(value) || 0);

    async function loadDashboard() {
        tombol.disabled = true;
        pesan.textContent = "Memuat data dashboard...";
        try {
            const response = await fetch("/dashboard");
            const text = await response.text();
            let data;
            try { data = text ? JSON.parse(text) : {}; }
            catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
            if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);

            const p = data.persediaan || {};
            const t = data.transaksi || {};
            const k = data.keuntungan || {};
            const e = data.pengeluaran || {};
            const map = {
                "jumlah-jenis-barang": p.jumlah_jenis_barang,
                "total-unit-stok": p.total_unit_stok,
                "nilai-modal-persediaan": rupiah(p.nilai_modal_persediaan),
                "jumlah-barang-stok-rendah": p.jumlah_barang_stok_rendah,
                "pembelian-hari-ini": rupiah(t.pembelian_hari_ini),
                "penjualan-hari-ini": rupiah(t.penjualan_hari_ini),
                "keuntungan-kotor-hari-ini": rupiah(k.keuntungan_kotor_hari_ini),
                "pengeluaran-hari-ini": rupiah(e.pengeluaran_hari_ini),
                "keuntungan-bersih-hari-ini": rupiah(k.keuntungan_bersih_hari_ini),
                "pembelian-bulan-ini": rupiah(t.pembelian_bulan_ini),
                "penjualan-bulan-ini": rupiah(t.penjualan_bulan_ini),
                "keuntungan-kotor-bulan-ini": rupiah(k.keuntungan_kotor_bulan_ini),
                "pengeluaran-bulan-ini": rupiah(e.pengeluaran_bulan_ini),
                "keuntungan-bersih-bulan-ini": rupiah(k.keuntungan_bersih_bulan_ini)
            };
            for (const [id, value] of Object.entries(map)) $(id).textContent = value ?? "0";
            pesan.textContent = "Dashboard berhasil diperbarui.";
        } catch (error) {
            pesan.textContent = `Dashboard gagal dimuat: ${error.message}`;
        } finally {
            tombol.disabled = false;
        }
    }

    tombol.addEventListener("click", loadDashboard);
    loadDashboard();
})();
