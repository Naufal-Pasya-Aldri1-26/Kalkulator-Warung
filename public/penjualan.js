const barangSelect = document.getElementById("barang-select");
const jumlahInput = document.getElementById("jumlah");
const formItem = document.getElementById("form-item");
const formPenjualan = document.getElementById("form-penjualan");
const daftarPenjualan = document.getElementById("daftar-penjualan");
const totalElement = document.getElementById("total-penjualan");
const pesanElement = document.getElementById("pesan");
const simpanButton = document.getElementById("simpan-penjualan");

const rupiah = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 2
});

let daftarBarang = [];
let items = [];

function tampilkanPesan(pesan) {
    pesanElement.textContent = pesan;
}

async function muatBarang() {
    try {
        const response = await fetch("/barang");

        if (!response.ok) {
            throw new Error("Gagal mengambil data barang.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Format data barang tidak sesuai.");
        }

        daftarBarang = data;

        barangSelect.replaceChildren();

        const opsiAwal = document.createElement("option");
        opsiAwal.value = "";
        opsiAwal.textContent = "Pilih barang";
        barangSelect.appendChild(opsiAwal);

        for (const barang of daftarBarang) {
            const option = document.createElement("option");
            option.value = String(barang.id_barang);
            option.textContent =
                `${barang.nama_barang} — stok: ${barang.stok}`;

            // Jangan tawarkan barang yang stoknya kosong.
            option.disabled = Number(barang.stok) <= 0;

            barangSelect.appendChild(option);
        }

        if (daftarBarang.length === 0) {
            opsiAwal.textContent = "Belum ada barang";
        }
    } catch (error) {
        console.error(error);

        barangSelect.replaceChildren();

        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Gagal memuat barang";
        barangSelect.appendChild(option);

        tampilkanPesan(
            "Daftar barang gagal dimuat. Periksa koneksi backend."
        );
    }
}

function renderDaftar() {
    daftarPenjualan.replaceChildren();

    let totalCents = 0;

    if (items.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = "Keranjang masih kosong.";

        row.appendChild(cell);
        daftarPenjualan.appendChild(row);
    }

    items.forEach((item, index) => {
        const subtotalCents =
            item.jumlah * item.hargaJualCents;

        totalCents += subtotalCents;

        const row = document.createElement("tr");

        const namaCell = document.createElement("td");
        namaCell.textContent = item.nama_barang;

        const stokCell = document.createElement("td");
        stokCell.textContent = String(item.stokTersedia);

        const jumlahCell = document.createElement("td");
        jumlahCell.textContent = String(item.jumlah);

        const hargaCell = document.createElement("td");
        hargaCell.textContent = rupiah.format(
            item.hargaJualCents / 100
        );

        const subtotalCell = document.createElement("td");
        subtotalCell.textContent = rupiah.format(
            subtotalCents / 100
        );

        const aksiCell = document.createElement("td");
        const hapusButton = document.createElement("button");

        hapusButton.type = "button";
        hapusButton.textContent = "Hapus";

        hapusButton.addEventListener("click", () => {
            items.splice(index, 1);
            renderDaftar();
            tampilkanPesan("Barang dihapus dari keranjang.");
        });

        aksiCell.appendChild(hapusButton);

        row.append(
            namaCell,
            stokCell,
            jumlahCell,
            hargaCell,
            subtotalCell,
            aksiCell
        );

        daftarPenjualan.appendChild(row);
    });

    totalElement.textContent = rupiah.format(totalCents / 100);
}

formItem.addEventListener("submit", (event) => {
    event.preventDefault();

    const barang = daftarBarang.find(
        (item) => String(item.id_barang) === barangSelect.value
    );

    const jumlah = Number(jumlahInput.value);

    if (!barang) {
        tampilkanPesan("Pilih barang yang valid terlebih dahulu.");
        return;
    }

    if (!Number.isInteger(jumlah) || jumlah <= 0) {
        tampilkanPesan(
            "Jumlah terjual harus berupa bilangan bulat positif."
        );
        return;
    }

    const stokTersedia = Number(barang.stok);
    const hargaJual = Number(barang.harga_jual);

    if (
        !Number.isInteger(stokTersedia) ||
        stokTersedia < 0 ||
        !Number.isFinite(hargaJual) ||
        hargaJual < 0
    ) {
        tampilkanPesan("Data stok atau harga barang tidak valid.");
        return;
    }

    const hargaJualCents = Math.round(hargaJual * 100);

    const itemLama = items.find(
        (item) => item.id_barang === Number(barang.id_barang)
    );

    const jumlahBaru = (itemLama?.jumlah ?? 0) + jumlah;

    if (jumlahBaru > stokTersedia) {
        tampilkanPesan(
            `Stok ${barang.nama_barang} tidak mencukupi. ` +
            `Stok tersedia: ${stokTersedia}.`
        );
        return;
    }

    if (itemLama) {
        itemLama.jumlah = jumlahBaru;
    } else {
        items.push({
            id_barang: Number(barang.id_barang),
            nama_barang: barang.nama_barang,
            stokTersedia,
            jumlah,
            hargaJualCents
        });
    }

    renderDaftar();
    tampilkanPesan("Barang ditambahkan ke keranjang.");

    jumlahInput.value = "1";
    barangSelect.value = "";
});

formPenjualan.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (items.length === 0) {
        tampilkanPesan(
            "Tambahkan minimal satu barang sebelum menyimpan transaksi."
        );
        return;
    }

    const payload = {
        catatan:
            document.getElementById("catatan").value.trim() || null,
        items: items.map((item) => ({
            id_barang: item.id_barang,
            jumlah: item.jumlah
        }))
    };

    simpanButton.disabled = true;
    tampilkanPesan("Menyimpan transaksi penjualan...");

    try {
        const response = await fetch("/penjualan", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || "Transaksi penjualan gagal disimpan."
            );
        }

        items = [];
        renderDaftar();
        formPenjualan.reset();

        const keuntungan = Number(result.keuntungan_kotor);

        tampilkanPesan(
            `Penjualan berhasil disimpan. ` +
            `ID transaksi: ${result.id_transaksi}. ` +
            `Total: ${rupiah.format(Number(result.total))}. ` +
            `Keuntungan kotor: ${rupiah.format(keuntungan)}.`
        );

        await muatBarang();
    } catch (error) {
        console.error(error);
        tampilkanPesan(
            error.message || "Terjadi kesalahan saat menyimpan."
        );
    } finally {
        simpanButton.disabled = false;
    }
});

renderDaftar();
muatBarang();