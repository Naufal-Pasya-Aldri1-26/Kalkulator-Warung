(() => {
    const $ = id => document.getElementById(id);
    const form = $('report-form');
    const startInput = $('date-start');
    const endInput = $('date-end');
    const message = $('report-message');
    const dailyRows = $('daily-rows');
    const productRows = $('product-rows');
    const monthlyRows = $('monthly-rows');

    const money = value => new Intl.NumberFormat('id-ID', {
        style: 'currency', currency: 'IDR', maximumFractionDigits: 0
    }).format(Number(value) || 0);
    const number = value => new Intl.NumberFormat('id-ID').format(Number(value) || 0);

    function localDateString(date) {
        const pad = value => String(value).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    function addCell(row, value, className = '') {
        const cell = document.createElement('td');
        cell.textContent = value;
        if (className) cell.className = className;
        row.appendChild(cell);
    }

    async function loadReport(event) {
        if (event) event.preventDefault();
        const mulai = startInput.value;
        const akhir = endInput.value;
        if (!mulai || !akhir || mulai > akhir) {
            message.textContent = 'Pilih rentang tanggal yang valid.';
            return;
        }

        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        message.textContent = 'Menghitung laporan...';
        try {
            const query = new URLSearchParams({ mulai, akhir });
            const response = await fetch(`/api/laporan-keuangan?${query}`, {
                credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }
            });
            const text = await response.text();
            let data;
            try { data = text ? JSON.parse(text) : {}; }
            catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
            if (!response.ok) {
                const diagnostic = data.detail ? `
Detail: ${data.detail}` : '';
                const code = data.code ? ` [${data.code}]` : '';
                throw new Error(`${data.error || `Permintaan gagal (HTTP ${response.status}).`}${code}${diagnostic}`);
            }

            const s = data.ringkasan || {};
            const fields = {
                'total-penjualan': money(s.total_penjualan),
                'total-pembelian': money(s.total_pembelian),
                'modal-terjual': money(s.modal_barang_terjual),
                'laba-kotor': money(s.laba_kotor),
                'total-pengeluaran': money(s.total_pengeluaran),
                'laba-bersih': money(s.laba_bersih),
                'jumlah-penjualan': `${number(s.jumlah_penjualan)} transaksi penjualan`,
                'jumlah-pembelian': `${number(s.jumlah_pembelian)} transaksi pembelian`,
                'jumlah-pengeluaran': `${number(s.jumlah_pengeluaran)} catatan pengeluaran`
            };
            for (const [id, value] of Object.entries(fields)) $(id).textContent = value;

            dailyRows.replaceChildren();
            if (!data.harian?.length) {
                const row = dailyRows.insertRow();
                addCell(row, 'Tidak ada transaksi atau pengeluaran pada periode ini.');
                row.firstChild.colSpan = 6;
            } else {
                for (const day of data.harian) {
                    const row = dailyRows.insertRow();
                    addCell(row, day.tanggal);
                    addCell(row, money(day.penjualan));
                    addCell(row, money(day.pembelian));
                    addCell(row, money(day.laba_kotor));
                    addCell(row, money(day.pengeluaran));
                    addCell(row, money(day.laba_bersih), Number(day.laba_bersih) < 0 ? 'negative-value' : '');
                }
            }

            monthlyRows.replaceChildren();
            if (!data.bulanan?.length) {
                const row = monthlyRows.insertRow();
                addCell(row, 'Tidak ada data bulanan pada periode ini.');
                row.firstChild.colSpan = 6;
            } else {
                for (const month of data.bulanan) {
                    const row = monthlyRows.insertRow();
                    addCell(row, month.bulan);
                    addCell(row, money(month.penjualan));
                    addCell(row, money(month.pembelian));
                    addCell(row, money(month.laba_kotor));
                    addCell(row, money(month.pengeluaran));
                    addCell(row, money(month.laba_bersih), Number(month.laba_bersih) < 0 ? 'negative-value' : '');
                }
            }

            productRows.replaceChildren();
            if (!data.barang_teratas?.length) {
                const row = productRows.insertRow();
                addCell(row, 'Belum ada penjualan pada periode ini.');
                row.firstChild.colSpan = 5;
            } else {
                for (const product of data.barang_teratas) {
                    const row = productRows.insertRow();
                    addCell(row, product.nama_barang || '-');
                    addCell(row, number(product.jumlah_terjual));
                    addCell(row, money(product.omzet));
                    addCell(row, money(product.modal_terjual));
                    addCell(row, money(product.laba_kotor));
                }
            }
            message.textContent = `Laporan ${mulai} sampai ${akhir} berhasil diperbarui.`;
        } catch (error) {
            message.textContent = `Laporan gagal dimuat: ${error.message}`;
            dailyRows.replaceChildren();
            productRows.replaceChildren();
            monthlyRows.replaceChildren();
            const monthlyError = monthlyRows.insertRow();
            addCell(monthlyError, 'Data tidak dapat dimuat.'); monthlyError.firstChild.colSpan = 6;
            const dailyError = dailyRows.insertRow();
            addCell(dailyError, 'Data tidak dapat dimuat.'); dailyError.firstChild.colSpan = 6;
            const productError = productRows.insertRow();
            addCell(productError, 'Data tidak dapat dimuat.'); productError.firstChild.colSpan = 5;
        } finally {
            submitButton.disabled = false;
        }
    }

    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    startInput.value = localDateString(firstDay);
    endInput.value = localDateString(today);
    form.addEventListener('submit', loadReport);
    loadReport();
})();
