(() => {
    const $ = id => document.getElementById(id);
    const downloadButton = $('download-backup');
    const fileInput = $('backup-file');
    const preview = $('backup-preview');
    const confirmCheckbox = $('restore-confirm');
    const confirmWord = $('confirm-word');
    const restoreButton = $('restore-backup');
    const message = $('backup-message');

    let selectedBackup = null;
    const formatNumber = value => new Intl.NumberFormat('id-ID').format(value);
    const expectedTables = ['barang', 'transaksi', 'detail_transaksi', 'pengeluaran'];

    function updateRestoreButton() {
        restoreButton.disabled = !selectedBackup || !confirmCheckbox.checked || confirmWord.value.trim() !== 'PULIHKAN';
    }

    async function parseResponse(response) {
        const text = await response.text();
        let data;
        try { data = text ? JSON.parse(text) : {}; }
        catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
        if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
        return data;
    }

    downloadButton.addEventListener('click', async () => {
        downloadButton.disabled = true;
        message.textContent = 'Menyiapkan file backup...';
        try {
            const response = await fetch('/api/backup/download', {
                method: 'GET', credentials: 'same-origin', cache: 'no-store',
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) await parseResponse(response);
            const blob = await response.blob();
            const disposition = response.headers.get('Content-Disposition') || '';
            const match = disposition.match(/filename="?([^";]+)"?/i);
            const filename = match?.[1] || `warungdb-backup-${new Date().toISOString().slice(0, 10)}.json`;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            message.textContent = 'Backup berhasil diunduh. Simpan file tersebut di tempat yang aman.';
        } catch (error) {
            message.textContent = `Backup gagal: ${error.message}`;
        } finally {
            downloadButton.disabled = false;
        }
    });

    fileInput.addEventListener('change', async () => {
        selectedBackup = null;
        preview.textContent = 'Memeriksa file...';
        updateRestoreButton();
        message.textContent = '';

        const file = fileInput.files?.[0];
        if (!file) {
            preview.textContent = 'Belum ada file yang dipilih.';
            return;
        }
        if (file.size > 4 * 1024 * 1024) {
            preview.textContent = 'File terlalu besar. Batas ukuran file adalah 4 MB pada deployment Vercel.';
            fileInput.value = '';
            return;
        }

        try {
            const backup = JSON.parse(await file.text());
            if (backup.format !== 'warungdb-json-backup' || backup.version !== 1 || !backup.tables) {
                throw new Error('Format file bukan backup WarungDB yang didukung.');
            }
            for (const table of expectedTables) {
                if (!Array.isArray(backup.tables[table])) throw new Error(`Data tabel ${table} tidak ditemukan.`);
            }
            const counts = expectedTables.map(table => `${table}: ${formatNumber(backup.tables[table].length)}`).join(' · ');
            selectedBackup = backup;
            preview.textContent = `File valid · Dibuat: ${backup.generatedAt || 'tanggal tidak tersedia'} · ${counts}`;
        } catch (error) {
            preview.textContent = `File tidak dapat digunakan: ${error.message}`;
            selectedBackup = null;
        }
        updateRestoreButton();
    });

    confirmCheckbox.addEventListener('change', updateRestoreButton);
    confirmWord.addEventListener('input', updateRestoreButton);

    restoreButton.addEventListener('click', async () => {
        if (!selectedBackup || !confirmCheckbox.checked || confirmWord.value.trim() !== 'PULIHKAN') return;
        const confirmed = window.confirm('Pemulihan akan mengganti data yang sekarang. Pastikan kamu sudah mengunduh backup terbaru. Lanjutkan?');
        if (!confirmed) return;

        restoreButton.disabled = true;
        message.textContent = 'Memulihkan data... Jangan tutup halaman ini.';
        try {
            const response = await fetch('/api/backup/restore', {
                method: 'POST', credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ backup: selectedBackup, confirm: true })
            });
            const data = await parseResponse(response);
            const counts = Object.entries(data.restored || {}).map(([table, count]) => `${table}: ${formatNumber(count)}`).join(' · ');
            message.textContent = `${data.message || 'Pemulihan selesai.'} ${counts}`;
            preview.textContent = `Pemulihan selesai dari file: ${fileInput.files?.[0]?.name || 'backup JSON'}.`;
            selectedBackup = null;
            fileInput.value = '';
            confirmCheckbox.checked = false;
            confirmWord.value = '';
        } catch (error) {
            message.textContent = `Pemulihan gagal: ${error.message}`;
        } finally {
            updateRestoreButton();
        }
    });
})();
