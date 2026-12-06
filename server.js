const fs = require("fs");
const path = require("path");
require("dotenv").config();

const express = require("express");
const { Pool } = require("pg");
const { createAuth } = require("./auth");

const registerBackupRoutes = require("./routes/backup.routes");
const registerFinancialReportRoutes = require("./routes/laporan-keuangan.routes");
const registerStockOpnameRoutes = require("./routes/stok-opname.routes");

const app = express();
const PORT = process.env.PORT || 3000;

const ssl = process.env.PG_CA_PATH
    ? {
        ca: fs.readFileSync(path.resolve(process.env.PG_CA_PATH), "utf8"),
        rejectUnauthorized: true
      }
    : { rejectUnauthorized: false };

const db = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "defaultdb",
    ssl,
    options: "-c search_path=defaultdb,public",
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000
});

app.use(express.json({ limit: "4mb" }));

const auth = createAuth({
    adminUsername: process.env.ADMIN_USERNAME,
    adminPasswordHash: process.env.ADMIN_PASSWORD_HASH,
    sessionSecret: process.env.SESSION_SECRET,
    secureCookies: process.env.NODE_ENV === "production"
});

app.post("/auth/login", auth.login);
app.post("/auth/logout", auth.logout);
app.get("/auth/session", auth.session);

app.use(auth.requireAuthentication);

registerBackupRoutes(app, db);
registerStockOpnameRoutes(app, db);
registerFinancialReportRoutes(app, db);

app.use(express.static(path.join(__dirname, "public")));

function validProduct(product) {
    if (!product || typeof product !== "object") return false;

    const nama_barang = String(product.nama_barang ?? "").trim();
    const harga_beli = Number(product.harga_beli);
    const harga_jual = Number(product.harga_jual);
    const stok = Number(product.stok ?? 0);
    const stok_minimum = Number(product.stok_minimum ?? 5);

    return nama_barang.length > 0 &&
        nama_barang.length <= 100 &&
        Number.isFinite(harga_beli) && harga_beli >= 0 &&
        Number.isFinite(harga_jual) && harga_jual >= 0 &&
        Number.isInteger(stok) && stok >= 0 &&
        Number.isInteger(stok_minimum) && stok_minimum >= 0;
}

function apiError(res, error, message) {
    console.error(message, error);
    return res.status(500).json({ error });
}

app.get("/barang", async (req, res) => {
    try {
        const { rows } = await db.query("SELECT * FROM barang ORDER BY id_barang DESC");
        res.json(rows);
    } catch (error) {
        apiError(res, "Gagal mengambil data barang.", error);
    }
});

app.post("/barang", async (req, res) => {
    if (!validProduct(req.body)) {
        return res.status(400).json({ error: "Periksa nama, harga, dan stok." });
    }
    try {
        const { nama_barang, harga_beli, harga_jual, stok, stok_minimum = 5 } = req.body;
        const result = await db.query(
            `INSERT INTO barang (nama_barang, harga_beli, harga_jual, stok, stok_minimum)
             VALUES ($1, $2, $3, $4, $5) RETURNING id_barang`,
            [nama_barang.trim(), Number(harga_beli), Number(harga_jual), Number(stok), Number(stok_minimum)]
        );
        res.status(201).json({
            message: "Barang berhasil ditambahkan.",
            id_barang: result.rows[0].id_barang
        });
    } catch (error) {
        apiError(res, "Gagal menambahkan barang.", error);
    }
});

app.put("/barang/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0 || !validProduct(req.body)) {
        return res.status(400).json({ error: "ID atau data barang tidak valid." });
    }
    try {
        const { nama_barang, harga_beli, harga_jual, stok, stok_minimum = 5 } = req.body;
        const result = await db.query(
            `UPDATE barang
             SET nama_barang = $1, harga_beli = $2, harga_jual = $3,
                 stok = $4, stok_minimum = $5
             WHERE id_barang = $6`,
            [nama_barang.trim(), Number(harga_beli), Number(harga_jual), Number(stok), Number(stok_minimum), id]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Barang tidak ditemukan." });
        }
        res.json({ message: "Barang berhasil diperbarui." });
    } catch (error) {
        apiError(res, "Gagal memperbarui barang.", error);
    }
});

app.delete("/barang/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "ID barang tidak valid." });
    }
    try {
        const result = await db.query("DELETE FROM barang WHERE id_barang = $1", [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Barang tidak ditemukan." });
        }
        return res.json({ message: "Barang berhasil dihapus." });
    } catch (error) {
        if (error.code === "23503") {
            return res.status(409).json({
                error: "Barang tidak dapat dihapus karena sudah digunakan dalam riwayat transaksi."
            });
        }
        return apiError(res, "Terjadi kesalahan saat menghapus barang.", error);
    }
});

app.get("/transaksi", async (req, res) => {
    try {
        const { rows } = await db.query(`
            SELECT id_transaksi, jenis_transaksi, tanggal_transaksi, total, catatan
            FROM transaksi ORDER BY tanggal_transaksi DESC
        `);
        res.json(rows);
    } catch (error) {
        apiError(res, "Gagal mengambil data transaksi.", error);
    }
});

app.get("/pengeluaran", async (req, res) => {
    try {
        const { rows } = await db.query(`
            SELECT id_pengeluaran, tanggal_pengeluaran, kategori, keterangan, jumlah
            FROM pengeluaran ORDER BY tanggal_pengeluaran DESC
        `);
        res.json(rows);
    } catch (error) {
        apiError(res, "Gagal mengambil data pengeluaran.", error);
    }
});

function validNote(value) {
    return value === null || (typeof value === "string" && value.length <= 255);
}

function normalizeTransactionItems(items, includePrice) {
    if (!Array.isArray(items) || items.length === 0) {
        throw Object.assign(new Error("Transaksi harus memiliki minimal satu barang."), { statusCode: 400 });
    }
    const seen = new Set();
    return items.map(item => {
        const id_barang = Number(item.id_barang);
        const jumlah = Number(item.jumlah);
        const harga_satuan = includePrice ? Number(item.harga_satuan) : undefined;
        if (!Number.isInteger(id_barang) || id_barang <= 0 ||
            !Number.isInteger(jumlah) || jumlah <= 0 ||
            (includePrice && (!Number.isFinite(harga_satuan) || harga_satuan < 0 || harga_satuan > 9999999999.99))) {
            throw Object.assign(new Error("ID barang, jumlah, atau harga tidak valid."), { statusCode: 400 });
        }
        if (seen.has(id_barang)) {
            throw Object.assign(new Error("Barang yang sama tidak boleh muncul dua kali dalam satu transaksi."), { statusCode: 400 });
        }
        seen.add(id_barang);
        return includePrice
            ? { id_barang, jumlah, harga_cents: Math.round(harga_satuan * 100) }
            : { id_barang, jumlah };
    });
}

app.post("/pembelian", async (req, res) => {
    const { items, catatan = null } = req.body || {};
    if (!validNote(catatan)) return res.status(400).json({ error: "Catatan harus berupa teks maksimal 255 karakter." });

    let normalized;
    try {
        normalized = normalizeTransactionItems(items, true);
    } catch (error) {
        return res.status(error.statusCode || 400).json({ error: error.message });
    }

    const client = await db.connect();
    try {
        await client.query("BEGIN");
        const trx = await client.query(
            `INSERT INTO transaksi (jenis_transaksi, total, catatan)
             VALUES ('PEMBELIAN', 0, $1) RETURNING id_transaksi`,
            [catatan]
        );
        const id_transaksi = trx.rows[0].id_transaksi;
        let totalCents = 0;

        for (const item of normalized) {
            const result = await client.query(
                `SELECT id_barang, harga_beli, stok FROM barang
                 WHERE id_barang = $1 FOR UPDATE`,
                [item.id_barang]
            );
            if (!result.rowCount) throw Object.assign(new Error(`Barang dengan ID ${item.id_barang} tidak ditemukan.`), { statusCode: 404 });

            const barang = result.rows[0];
            const stokLama = Number(barang.stok);
            const modalLamaCents = Math.round(Number(barang.harga_beli) * 100);
            if (!Number.isInteger(stokLama) || stokLama < 0 || stokLama + item.jumlah > 2147483647) {
                throw Object.assign(new Error("Jumlah stok melebihi batas yang diperbolehkan."), { statusCode: 400 });
            }

            const subtotalCents = item.jumlah * item.harga_cents;
            if (!Number.isSafeInteger(subtotalCents) || totalCents + subtotalCents > Number.MAX_SAFE_INTEGER) {
                throw Object.assign(new Error("Nilai total transaksi terlalu besar."), { statusCode: 400 });
            }

            const stokBaru = stokLama + item.jumlah;
            const modalBaruCents = Math.round((stokLama * modalLamaCents + item.jumlah * item.harga_cents) / stokBaru);

            await client.query(
                `INSERT INTO detail_transaksi
                 (id_transaksi, id_barang, jumlah, harga_satuan, modal_satuan, subtotal)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [id_transaksi, item.id_barang, item.jumlah, item.harga_cents / 100, item.harga_cents / 100, subtotalCents / 100]
            );
            await client.query(
                `UPDATE barang SET stok = stok + $1, harga_beli = $2 WHERE id_barang = $3`,
                [item.jumlah, modalBaruCents / 100, item.id_barang]
            );
            totalCents += subtotalCents;
        }

        await client.query("UPDATE transaksi SET total = $1 WHERE id_transaksi = $2", [totalCents / 100, id_transaksi]);
        await client.query("COMMIT");
        return res.status(201).json({ message: "Transaksi pembelian berhasil dicatat.", id_transaksi, total: totalCents / 100 });
    } catch (error) {
        await client.query("ROLLBACK");
        if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
        return apiError(res, "Transaksi pembelian gagal diproses.", error);
    } finally {
        client.release();
    }
});

app.post("/penjualan", async (req, res) => {
    const { items, catatan = null } = req.body || {};
    if (!validNote(catatan)) return res.status(400).json({ error: "Catatan harus berupa teks maksimal 255 karakter." });

    let normalized;
    try {
        normalized = normalizeTransactionItems(items, false);
    } catch (error) {
        return res.status(error.statusCode || 400).json({ error: error.message });
    }

    const client = await db.connect();
    try {
        await client.query("BEGIN");
        const trx = await client.query(
            `INSERT INTO transaksi (jenis_transaksi, total, catatan)
             VALUES ('PENJUALAN', 0, $1) RETURNING id_transaksi`,
            [catatan]
        );
        const id_transaksi = trx.rows[0].id_transaksi;
        let totalPenjualanCents = 0;
        let totalModalCents = 0;

        for (const item of normalized) {
            const result = await client.query(
                `SELECT id_barang, nama_barang, harga_jual, harga_beli, stok
                 FROM barang WHERE id_barang = $1 FOR UPDATE`,
                [item.id_barang]
            );
            if (!result.rowCount) throw Object.assign(new Error(`Barang dengan ID ${item.id_barang} tidak ditemukan.`), { statusCode: 404 });

            const barang = result.rows[0];
            const stok = Number(barang.stok);
            const hargaJualCents = Math.round(Number(barang.harga_jual) * 100);
            const modalCents = Math.round(Number(barang.harga_beli) * 100);
            if (!Number.isInteger(stok) || stok < 0 ||
                !Number.isSafeInteger(hargaJualCents) || hargaJualCents < 0 ||
                !Number.isSafeInteger(modalCents) || modalCents < 0) {
                throw Object.assign(new Error(`Data stok atau harga untuk ${barang.nama_barang} tidak valid.`), { statusCode: 400 });
            }
            if (stok < item.jumlah) {
                throw Object.assign(new Error(`Stok ${barang.nama_barang} tidak mencukupi. Stok tersedia: ${stok}.`), { statusCode: 409 });
            }

            const subtotal = item.jumlah * hargaJualCents;
            const modalTotal = item.jumlah * modalCents;
            const limit = 99999999999999;
            if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(modalTotal) ||
                totalPenjualanCents + subtotal > limit || totalModalCents + modalTotal > limit) {
                throw Object.assign(new Error("Nilai transaksi melebihi batas yang diperbolehkan."), { statusCode: 400 });
            }

            await client.query(
                `INSERT INTO detail_transaksi
                 (id_transaksi, id_barang, jumlah, harga_satuan, modal_satuan, subtotal)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [id_transaksi, item.id_barang, item.jumlah, hargaJualCents / 100, modalCents / 100, subtotal / 100]
            );
            await client.query("UPDATE barang SET stok = stok - $1 WHERE id_barang = $2", [item.jumlah, item.id_barang]);
            totalPenjualanCents += subtotal;
            totalModalCents += modalTotal;
        }

        await client.query("UPDATE transaksi SET total = $1 WHERE id_transaksi = $2", [totalPenjualanCents / 100, id_transaksi]);
        await client.query("COMMIT");
        return res.status(201).json({
            message: "Transaksi penjualan berhasil dicatat.",
            id_transaksi,
            total: totalPenjualanCents / 100,
            total_modal: totalModalCents / 100,
            keuntungan_kotor: (totalPenjualanCents - totalModalCents) / 100
        });
    } catch (error) {
        await client.query("ROLLBACK");
        if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
        return apiError(res, "Transaksi penjualan gagal diproses.", error);
    } finally {
        client.release();
    }
});

app.get("/riwayat-transaksi", async (req, res) => {
    try {
        const { rows } = await db.query(`
            SELECT t.id_transaksi, t.jenis_transaksi,
                to_char(t.tanggal_transaksi, 'YYYY-MM-DD HH24:MI:SS') AS tanggal_transaksi,
                t.total AS total_transaksi, t.catatan, dt.id_detail, dt.id_barang,
                COALESCE(b.nama_barang, CONCAT('Barang #', dt.id_barang)) AS nama_barang,
                dt.jumlah, dt.harga_satuan, dt.modal_satuan, dt.subtotal,
                CASE WHEN t.jenis_transaksi = 'PENJUALAN'
                     THEN (dt.harga_satuan - dt.modal_satuan) * dt.jumlah
                     ELSE 0 END AS keuntungan_kotor
            FROM transaksi t
            LEFT JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
            LEFT JOIN barang b ON b.id_barang = dt.id_barang
            ORDER BY t.tanggal_transaksi DESC, t.id_transaksi DESC, dt.id_detail ASC
        `);
        res.json(rows);
    } catch (error) {
        apiError(res, "Gagal mengambil riwayat transaksi.", error);
    }
});

app.get("/stok-menipis", async (req, res) => {
    try {
        const { rows } = await db.query(`
            SELECT id_barang, nama_barang, harga_beli, harga_jual, stok, stok_minimum,
                GREATEST((stok_minimum * 2) - stok, 0) AS rekomendasi_pembelian
            FROM barang WHERE stok <= stok_minimum
            ORDER BY stok ASC, nama_barang ASC
        `);
        res.json(rows);
    } catch (error) {
        apiError(res, "Gagal mengambil data stok menipis.", error);
    }
});

app.post("/pengeluaran", async (req, res) => {
    const { kategori, keterangan = null, jumlah } = req.body || {};
    const kategoriBersih = typeof kategori === "string" ? kategori.trim() : "";
    const keteranganBersih = typeof keterangan === "string" ? keterangan.trim() : keterangan;
    const jumlahAngka = Number(jumlah);

    if (!kategoriBersih || kategoriBersih.length > 100) {
        return res.status(400).json({ error: "Kategori wajib diisi, maksimal 100 karakter." });
    }
    if (keteranganBersih !== null &&
        (typeof keteranganBersih !== "string" || keteranganBersih.length > 255)) {
        return res.status(400).json({ error: "Keterangan maksimal 255 karakter." });
    }
    if (!Number.isFinite(jumlahAngka) || jumlahAngka <= 0 || jumlahAngka > 90000000000000) {
        return res.status(400).json({ error: "Jumlah pengeluaran harus lebih besar dari nol." });
    }
    const jumlahSen = Math.round(jumlahAngka * 100);
    if (!Number.isSafeInteger(jumlahSen) || jumlahSen <= 0) {
        return res.status(400).json({ error: "Nilai pengeluaran tidak valid." });
    }

    try {
        const result = await db.query(
            `INSERT INTO pengeluaran (kategori, keterangan, jumlah)
             VALUES ($1, $2, $3) RETURNING id_pengeluaran`,
            [kategoriBersih, keteranganBersih || null, jumlahSen / 100]
        );
        res.status(201).json({
            message: "Pengeluaran berhasil dicatat.",
            id_pengeluaran: result.rows[0].id_pengeluaran,
            kategori: kategoriBersih,
            jumlah: jumlahSen / 100
        });
    } catch (error) {
        apiError(res, "Pengeluaran gagal disimpan.", error);
    }
});

app.get("/dashboard", async (req, res) => {
    try {
        const [barangResult, transaksiResult, profitResult, expenseResult] = await Promise.all([
            db.query(`
                SELECT COUNT(*) AS jumlah_jenis_barang, COALESCE(SUM(stok), 0) AS total_unit_stok,
                    COALESCE(SUM(stok * harga_beli), 0) AS nilai_modal_persediaan,
                    COALESCE(SUM(CASE WHEN stok <= stok_minimum THEN 1 ELSE 0 END), 0) AS jumlah_barang_stok_rendah
                FROM barang
            `),
            db.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN jenis_transaksi = 'PEMBELIAN' AND tanggal_transaksi::date = CURRENT_DATE THEN total ELSE 0 END), 0) AS pembelian_hari_ini,
                    COALESCE(SUM(CASE WHEN jenis_transaksi = 'PENJUALAN' AND tanggal_transaksi::date = CURRENT_DATE THEN total ELSE 0 END), 0) AS penjualan_hari_ini,
                    COALESCE(SUM(CASE WHEN jenis_transaksi = 'PEMBELIAN' AND date_trunc('month', tanggal_transaksi) = date_trunc('month', CURRENT_DATE) THEN total ELSE 0 END), 0) AS pembelian_bulan_ini,
                    COALESCE(SUM(CASE WHEN jenis_transaksi = 'PENJUALAN' AND date_trunc('month', tanggal_transaksi) = date_trunc('month', CURRENT_DATE) THEN total ELSE 0 END), 0) AS penjualan_bulan_ini
                FROM transaksi
            `),
            db.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN t.tanggal_transaksi::date = CURRENT_DATE THEN (dt.harga_satuan - dt.modal_satuan) * dt.jumlah ELSE 0 END), 0) AS keuntungan_kotor_hari_ini,
                    COALESCE(SUM(CASE WHEN date_trunc('month', t.tanggal_transaksi) = date_trunc('month', CURRENT_DATE) THEN (dt.harga_satuan - dt.modal_satuan) * dt.jumlah ELSE 0 END), 0) AS keuntungan_kotor_bulan_ini
                FROM transaksi t INNER JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
                WHERE t.jenis_transaksi = 'PENJUALAN'
            `),
            db.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN tanggal_pengeluaran::date = CURRENT_DATE THEN jumlah ELSE 0 END), 0) AS pengeluaran_hari_ini,
                    COALESCE(SUM(CASE WHEN date_trunc('month', tanggal_pengeluaran) = date_trunc('month', CURRENT_DATE) THEN jumlah ELSE 0 END), 0) AS pengeluaran_bulan_ini
                FROM pengeluaran
            `)
        ]);

        const barang = barangResult.rows[0];
        const transaksi = transaksiResult.rows[0];
        const keuntungan = profitResult.rows[0];
        const pengeluaran = expenseResult.rows[0];

        return res.json({
            persediaan: barang,
            transaksi,
            keuntungan: {
                ...keuntungan,
                keuntungan_bersih_hari_ini: Number(keuntungan.keuntungan_kotor_hari_ini) - Number(pengeluaran.pengeluaran_hari_ini),
                keuntungan_bersih_bulan_ini: Number(keuntungan.keuntungan_kotor_bulan_ini) - Number(pengeluaran.pengeluaran_bulan_ini)
            },
            pengeluaran
        });
    } catch (error) {
        apiError(res, "Gagal mengambil data dashboard.", error);
    }
});

app.use((req, res) => {
    const apiPrefixes = [
        "/barang", "/transaksi", "/riwayat-transaksi", "/pembelian",
        "/penjualan", "/stok-menipis", "/pengeluaran", "/dashboard",
        "/api/backup", "/api/stok-opname", "/api/riwayat-stok", "/api/laporan-keuangan"
    ];
    if (apiPrefixes.some(prefix => req.path === prefix || req.path.startsWith(prefix + "/"))) {
        return res.status(404).json({ error: `Endpoint API tidak ditemukan: ${req.method} ${req.path}` });
    }
    return res.status(404).send("Halaman tidak ditemukan.");
});

async function startServer() {
    try {
        await db.query("SELECT 1");
        app.listen(PORT, "0.0.0.0", () => {
            console.log(`WarungDB PostgreSQL berjalan di port ${PORT}`);
        });
    } catch (error) {
        console.error("Gagal terhubung ke PostgreSQL:", error.message);
        process.exit(1);
    }
}

startServer();

process.on("SIGTERM", async () => {
    await db.end();
    process.exit(0);
});
