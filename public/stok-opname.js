(() => {
    const $ = id => document.getElementById(id);
    const form = $('stocktake-form');
    const rows = $('stocktake-rows');
    const message = $('stocktake-message');
    const submitButton = $('submit-stocktake');
    const reloadButton = $('reload-stock');

    let products = [];
    const number = value => new Intl.NumberFormat('id-ID').format(Number(value) || 0);

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                ...(options.body ? { 'Content-Type': 'application/json' } : {}),
                Accept: 'application/json',
                ...options.headers
            }
        });
        const text = await response.text();
        let data;
        try { data = text ? JSON.parse(text) : {}; }
        catch { throw new Error(`Server tidak mengirim JSON yang valid (HTTP ${response.status}).`); }
        if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
        return data;
    }

    function updateDifference(input) {
        const tr = input.closest('tr');
        const diff = tr.querySelector('.stock-difference');
        const current = Number(input.dataset.current);
        if (input.value === '') {
            diff.textContent = 'Belum dihitung';
            diff.className = 'stock-difference';
            return;
        }
        const counted = Number(input.value);
        if (!Number.isSafeInteger(counted) || counted < 0) {
            diff.textContent = 'Angka tidak valid';
            diff.className = 'stock-difference stock-invalid';
            return;
        }
        const delta = counted - current;
        diff.textContent = delta > 0 ? `+${number(delta)}` : number(delta);
        diff.className = `stock-difference ${delta > 0 ? 'stock-positive' : delta < 0 ? 'stock-negative' : 'stock-zero'}`;
    }

    function renderProducts() {
        rows.replaceChildren();
        if (!products.length) {
            const tr = rows.insertRow();
            const td = tr.insertCell();
            td.colSpan = 4;
            td.textContent = 'Belum ada barang yang terdaftar.';
            submitButton.disabled = true;
            return;
        }

        for (const product of products) {
            const tr = rows.insertRow();
            const name = tr.insertCell();
            name.textContent = product.nama_barang;
            const system = tr.insertCell();
            system.textContent = number(product.stok);
            const inputCell = tr.insertCell();
            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.step = '1';
            input.inputMode = 'numeric';
            input.placeholder = 'Hitung fisik';
            input.className = 'stock-count-input';
            input.dataset.id = String(product.id_barang);
            input.dataset.current = String(product.stok);
            input.setAttribute('aria-label', `Stok fisik ${product.nama_barang}`);
            input.addEventListener('input', () => updateDifference(input));
            inputCell.appendChild(input);
            const difference = tr.insertCell();
            difference.textContent = 'Belum dihitung';
            difference.className = 'stock-difference';
        }
        submitButton.disabled = false;
    }

    async function loadProducts() {
        reloadButton.disabled = true;
        submitButton.disabled = true;
        message.textContent = 'Memuat daftar barang...';
        try {
            const data = await request('/api/stok-opname/barang');
            if (!Array.isArray(data)) throw new Error('Format daftar barang tidak sesuai.');
            products = data;
            renderProducts();
            message.textContent = `${number(products.length)} jenis barang berhasil dimuat.`;
        } catch (error) {
            products = [];
            rows.replaceChildren();
            const tr = rows.insertRow();
            const td = tr.insertCell();
            td.colSpan = 4;
            td.textContent = error.message;
            message.textContent = `Gagal memuat barang: ${error.message}`;
        } finally {
            reloadButton.disabled = false;
        }
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const inputs = [...document.querySelectorAll('.stock-count-input')];
        const items = [];
        for (const input of inputs) {
            if (input.value === '') continue;
            const stok_fisik = Number(input.value);
            if (!Number.isSafeInteger(stok_fisik) || stok_fisik < 0 || stok_fisik > 2147483647) {
                message.textContent = 'Semua stok fisik harus berupa bilangan bulat dari 0 sampai 2.147.483.647.';
                input.focus();
                return;
            }
            items.push({ id_barang: Number(input.dataset.id), stok_fisik });
        }
        if (!items.length) {
            message.textContent = 'Isi setidaknya satu kolom stok fisik sebelum menyimpan.';
            return;
        }

        const changed = items.filter(item => {
            const product = products.find(p => p.id_barang === item.id_barang);
            return product && product.stok !== item.stok_fisik;
        }).length;
        const confirmation = `Simpan hasil hitung ${items.length} barang? ${changed} barang akan mengalami perubahan stok.`;
        if (!window.confirm(confirmation)) return;

        submitButton.disabled = true;
        reloadButton.disabled = true;
        message.textContent = 'Menyimpan hasil stok opname...';
        try {
            const result = await request('/api/stok-opname', {
                method: 'POST',
                body: JSON.stringify({
                    items,
                    keterangan: $('stocktake-note').value.trim() || null
                })
            });
            $('stocktake-note').value = '';
            message.textContent = `${result.message} ${number(result.jumlah_diperiksa)} barang diperiksa; ${number(result.jumlah_barang_berubah)} stok diperbarui.`;
            await loadProducts();
        } catch (error) {
            message.textContent = `Stok opname gagal: ${error.message}`;
        } finally {
            submitButton.disabled = products.length === 0;
            reloadButton.disabled = false;
        }
    });

    reloadButton.addEventListener('click', loadProducts);
    loadProducts();
})();
