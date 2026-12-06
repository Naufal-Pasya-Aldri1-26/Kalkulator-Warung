(() => {
    const $ = id => document.getElementById(id);
    const form = $('history-filter');
    const start = $('history-start');
    const end = $('history-end');
    const rows = $('stock-history-rows');
    const message = $('history-message');
    const moneyNumber = value => new Intl.NumberFormat('id-ID').format(Number(value) || 0);

    function localDateString(date) {
        const pad = value => String(value).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }
    function addCell(tr, value, className = '') {
        const td = tr.insertCell();
        td.textContent = value == null || value === '' ? '—' : String(value);
        if (className) td.className = className;
        return td;
    }
    function formatDate(value) {
        if (!value) return '—';
        const safe = String(value).replace(' ', 'T');
        const date = new Date(safe);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('id-ID');
    }
    function label(kind) {
        return ({ PEMBELIAN: 'Pembelian / stok masuk', PENJUALAN: 'Penjualan / stok keluar', STOK_OPNAME: 'Stok opname' })[kind] || kind;
    }

    async function loadHistory(event) {
        if (event) event.preventDefault();
        if (!start.value || !end.value || start.value > end.value) {
            message.textContent = 'Pilih rentang tanggal yang valid.';
            return;
        }
        const reload = $('history-reload');
        reload.disabled = true;
        message.textContent = 'Memuat riwayat perubahan stok...';
        try {
            const query = new URLSearchParams({ mulai: start.value, akhir: end.value });
            const response = await fetch(`/api/riwayat-stok?${query}`, {
                credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }
            });
            const text = await response.text();
            let data;
            try { data = text ? JSON.parse(text) : []; }
            catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
            if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
            if (!Array.isArray(data)) throw new Error('Format riwayat stok tidak sesuai.');

            rows.replaceChildren();
            if (!data.length) {
                const tr = rows.insertRow();
                addCell(tr, 'Belum ada perubahan stok pada periode ini.').colSpan = 7;
            } else {
                for (const item of data) {
                    const tr = rows.insertRow();
                    addCell(tr, formatDate(item.tanggal_perubahan));
                    addCell(tr, label(item.jenis_perubahan));
                    addCell(tr, item.nama_barang);
                    const change = Number(item.perubahan) || 0;
                    addCell(tr, change > 0 ? `+${moneyNumber(change)}` : moneyNumber(change), change > 0 ? 'stock-positive' : change < 0 ? 'stock-negative' : '');
                    addCell(tr, item.stok_sebelum == null ? '—' : moneyNumber(item.stok_sebelum));
                    addCell(tr, item.stok_sesudah == null ? '—' : moneyNumber(item.stok_sesudah));
                    addCell(tr, item.keterangan);
                }
            }
            message.textContent = `${moneyNumber(data.length)} catatan ditemukan. Maksimal 500 catatan terbaru ditampilkan.`;
        } catch (error) {
            rows.replaceChildren();
            const tr = rows.insertRow();
            addCell(tr, error.message).colSpan = 7;
            message.textContent = `Riwayat stok gagal dimuat: ${error.message}`;
        } finally {
            reload.disabled = false;
        }
    }

    const today = new Date();
    start.value = localDateString(new Date(today.getFullYear(), today.getMonth(), 1));
    end.value = localDateString(today);
    form.addEventListener('submit', loadHistory);
    $('history-reload').addEventListener('click', () => loadHistory());
    loadHistory();
})();
