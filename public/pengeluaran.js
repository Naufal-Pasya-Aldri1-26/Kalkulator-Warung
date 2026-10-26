(() => {
    const $ = id => document.getElementById(id);
    const form = $("form-pengeluaran");
    const simpan = $("simpan-pengeluaran");
    const daftar = $("daftar-pengeluaran");
    const totalEl = $("total-pengeluaran");
    const pesanForm = $("pesan-form");
    const pesanRiwayat = $("pesan-riwayat");
    const tombolMuat = $("muat-ulang");
    const rupiah = value => new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 2
    }).format(Number(value) || 0);

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers }
        });
        const text = await response.text();
        let data;
        try { data = text ? JSON.parse(text) : {}; }
        catch { throw new Error(`Server mengirim halaman HTML, bukan JSON (HTTP ${response.status}). Periksa URL dan server.js.`); }
        if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
        return data;
    }

    function addCell(tr, value) {
        const td = document.createElement("td");
        td.textContent = value == null || value === "" ? "—" : String(value);
        tr.appendChild(td);
    }

    async function loadPengeluaran() {
        tombolMuat.disabled = true;
        pesanRiwayat.textContent = "Memuat data pengeluaran...";
        try {
            const rows = await request("/pengeluaran");
            daftar.replaceChildren();
            if (!Array.isArray(rows) || rows.length === 0) {
                const tr = document.createElement("tr");
                const td = document.createElement("td");
                td.colSpan = 5;
                td.textContent = "Belum ada pengeluaran yang tercatat.";
                tr.appendChild(td);
                daftar.appendChild(tr);
            } else {
                for (const row of rows) {
                    const tr = document.createElement("tr");
                    addCell(tr, row.id_pengeluaran);
                    addCell(tr, row.tanggal_pengeluaran ? new Date(String(row.tanggal_pengeluaran).replace(" ", "T")).toLocaleString("id-ID") : "—");
                    addCell(tr, row.kategori);
                    addCell(tr, row.keterangan);
                    addCell(tr, rupiah(row.jumlah));
                    daftar.appendChild(tr);
                }
            }
            totalEl.textContent = rupiah(rows.reduce((sum, row) => sum + Number(row.jumlah || 0), 0));
            pesanRiwayat.textContent = "Data pengeluaran berhasil dimuat.";
        } catch (error) {
            daftar.replaceChildren();
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 5;
            td.textContent = `Data pengeluaran gagal dimuat: ${error.message}`;
            tr.appendChild(td);
            daftar.appendChild(tr);
            pesanRiwayat.textContent = error.message;
        } finally {
            tombolMuat.disabled = false;
        }
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        simpan.disabled = true;
        pesanForm.textContent = "Menyimpan pengeluaran...";
        try {
            const payload = {
                kategori: $("kategori").value,
                jumlah: $("jumlah").value,
                keterangan: $("keterangan").value.trim() || null
            };
            const result = await request("/pengeluaran", {
                method: "POST", body: JSON.stringify(payload)
            });
            form.reset();
            pesanForm.textContent = result.message || "Pengeluaran berhasil disimpan.";
            await loadPengeluaran();
        } catch (error) {
            pesanForm.textContent = `Pengeluaran gagal disimpan: ${error.message}`;
        } finally {
            simpan.disabled = false;
        }
    });

    tombolMuat.addEventListener("click", loadPengeluaran);
    loadPengeluaran();
})();
