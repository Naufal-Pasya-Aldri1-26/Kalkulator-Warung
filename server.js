const fs = require("fs");
require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();
console.log("SERVER.JS AKTIF:", __filename);
const PORT = process.env.PORT || 3000;

const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: {
        ca: fs.readFileSync(path.join(__dirname, "ca.pem"))
    }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function validProduct(product) {
    if (!product || typeof product !== "object") {
        return false;
    }

    const nama_barang = String(
        product.nama_barang ?? ""
    ).trim();

    const harga_beli = Number(product.harga_beli);
    const harga_jual = Number(product.harga_jual);
    const stok = Number(product.stok ?? 0);

    const stok_minimum = Number(
        product.stok_minimum ?? 5
    );

    return (
        nama_barang.length > 0 &&
        nama_barang.length <= 100 &&
        Number.isFinite(harga_beli) &&
        harga_beli >= 0 &&
        Number.isFinite(harga_jual) &&
        harga_jual >= 0 &&
        Number.isInteger(stok) &&
        stok >= 0 &&
        Number.isInteger(stok_minimum) &&
        stok_minimum >= 0
    );
}

app.get("/barang", async (req, res) => {
    try {
        const [rows] = await db.query(
            "SELECT * FROM barang ORDER BY id_barang DESC"
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Gagal mengambil data barang." });
    }
});

app.post("/barang", async (req, res) => {
    if (!validProduct(req.body)) {
        return res.status(400).json({ error: "Periksa nama, harga, dan stok." });
    }

    try {
        const { nama_barang, harga_beli, harga_jual, stok, stok_minimum = 5 } = req.body;
        const [result] = await db.execute(
            `INSERT INTO barang
             (nama_barang, harga_beli, harga_jual, stok, stok_minimum)
             VALUES (?, ?, ?, ?, ?)`,
            [nama_barang.trim(), Number(harga_beli),
             Number(harga_jual), Number(stok), Number(stok_minimum)]
        );

        res.status(201).json({
            message: "Barang berhasil ditambahkan.",
            id_barang: result.insertId
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Gagal menambahkan barang." });
    }
});

app.put("/barang/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0 || !validProduct(req.body)) {
        return res.status(400).json({ error: "ID atau data barang tidak valid." });
    }

    try {
        const { nama_barang, harga_beli, harga_jual, stok, stok_minimum = 5 } = req.body;
        const [result] = await db.execute(
            `UPDATE barang
             SET nama_barang = ?, harga_beli = ?, harga_jual = ?, stok = ?, stok_minimum = ?
             WHERE id_barang = ?`,
            [nama_barang.trim(), Number(harga_beli),
             Number(harga_jual), Number(stok), Number(stok_minimum), id]
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.execute(
                "SELECT id_barang FROM barang WHERE id_barang = ?", [id]
            );
            if (rows.length === 0) {
                return res.status(404).json({ error: "Barang tidak ditemukan." });
            }
        }

        res.json({ message: "Barang berhasil diperbarui." });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Gagal memperbarui barang." });
    }
});

app.delete("/barang/:id", async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "ID barang tidak valid."
        });
    }

    try {
        const [result] = await db.query(
            "DELETE FROM barang WHERE id_barang = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: "Barang tidak ditemukan."
            });
        }

        return res.json({
            message: "Barang berhasil dihapus."
        });
    } catch (error) {
        console.error("Gagal menghapus barang:", error);

        if (
            error.code === "ER_ROW_IS_REFERENCED_2" ||
            error.code === "ER_ROW_IS_REFERENCED"
        ) {
            return res.status(409).json({
                error:
                    "Barang tidak dapat dihapus karena sudah digunakan dalam riwayat transaksi."
            });
        }

        return res.status(500).json({
            error: "Terjadi kesalahan saat menghapus barang."
        });
    }
});

async function startServer() {
    try {
        await db.query("SELECT 1");

        // Buat tabel pendukung jika belum ada. Tabel barang tidak diubah.
        await db.query(`
            CREATE TABLE IF NOT EXISTS transaksi (
                id_transaksi INT AUTO_INCREMENT PRIMARY KEY,
                jenis_transaksi ENUM('PEMBELIAN', 'PENJUALAN') NOT NULL,
                tanggal_transaksi DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                total DECIMAL(14,2) NOT NULL DEFAULT 0,
                catatan VARCHAR(255) NULL
            ) ENGINE=InnoDB
        `);

        await db.query(`
            CREATE TABLE IF NOT EXISTS detail_transaksi (
                id_detail INT AUTO_INCREMENT PRIMARY KEY,
                id_transaksi INT NOT NULL,
                id_barang INT NOT NULL,
                jumlah INT NOT NULL,
                harga_satuan DECIMAL(12,2) NOT NULL,
                modal_satuan DECIMAL(12,2) NOT NULL DEFAULT 0,
                subtotal DECIMAL(14,2) NOT NULL,
                INDEX idx_detail_transaksi_transaksi (id_transaksi),
                INDEX idx_detail_transaksi_barang (id_barang),
                CONSTRAINT fk_detail_transaksi_transaksi
                    FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi)
                    ON DELETE CASCADE,
                CONSTRAINT fk_detail_transaksi_barang
                    FOREIGN KEY (id_barang) REFERENCES barang(id_barang)
                    ON DELETE RESTRICT
            ) ENGINE=InnoDB
        `);

        await db.query(`
            CREATE TABLE IF NOT EXISTS pengeluaran (
                id_pengeluaran INT AUTO_INCREMENT PRIMARY KEY,
                tanggal_pengeluaran DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                kategori VARCHAR(100) NOT NULL,
                keterangan VARCHAR(255) NULL,
                jumlah DECIMAL(14,2) NOT NULL
            ) ENGINE=InnoDB
        `);
        app.get("/transaksi", async (req, res) => {
            try {
                const [rows] = await db.query(`
                    SELECT
                        id_transaksi,
                        jenis_transaksi,
                        tanggal_transaksi,
                        total,
                        catatan
                    FROM transaksi
                    ORDER BY tanggal_transaksi DESC
                `);

                res.json(rows);
            } catch (error) {
                console.error("Gagal mengambil data transaksi:", error);
                res.status(500).json({
                    error: "Gagal mengambil data transaksi."
                });
            }
            });
        app.get("/pengeluaran", async (req, res) => {
            try {
                const [rows] = await db.query(`
                    SELECT
                        id_pengeluaran,
                        tanggal_pengeluaran,
                        kategori,
                        keterangan,
                        jumlah
                    FROM pengeluaran
                    ORDER BY tanggal_pengeluaran DESC
                `);

                res.json(rows);
            } catch (error) {
                console.error("Gagal mengambil data pengeluaran:", error);
                res.status(500).json({
                    error: "Gagal mengambil data pengeluaran."
                });
            }
        });    
        app.post("/pembelian", async (req, res) => {
            console.log("ENDPOINT PEMBELIAN TERPANGGIL");

            const { items, catatan = null } = req.body || {};

            // Validasi data transaksi
            if (!Array.isArray(items) || items.length === 0) {
                return res.status(400).json({
                    error: "Transaksi harus memiliki minimal satu barang."
                });
            }

            if (
                catatan !== null &&
                (typeof catatan !== "string" || catatan.length > 255)
            ) {
                return res.status(400).json({
                    error: "Catatan harus berupa teks maksimal 255 karakter."
                });
            }

            const normalizedItems = [];
            const usedIds = new Set();

            for (const item of items) {
                const id_barang = Number(item.id_barang);
                const jumlah = Number(item.jumlah);
                const harga_satuan = Number(item.harga_satuan);

                if (
                    !Number.isInteger(id_barang) ||
                    id_barang <= 0 ||
                    !Number.isInteger(jumlah) ||
                    jumlah <= 0 ||
                    !Number.isFinite(harga_satuan) ||
                    harga_satuan < 0 ||
                    harga_satuan > 9999999999.99
                ) {
                    return res.status(400).json({
                        error: "ID barang, jumlah, atau harga beli tidak valid."
                    });
                }

                if (usedIds.has(id_barang)) {
                    return res.status(400).json({
                        error: "Barang yang sama tidak boleh muncul dua kali dalam satu transaksi."
                    });
                }

                usedIds.add(id_barang);

                normalizedItems.push({
                    id_barang,
                    jumlah,
                    harga_satuan: Math.round(harga_satuan * 100)
                });
            }

            let connection;

            try {
                connection = await db.getConnection();
                await connection.beginTransaction();

                // Buat catatan transaksi pembelian
                const [transaksiResult] = await connection.execute(
                    `INSERT INTO transaksi
                        (jenis_transaksi, total, catatan)
                    VALUES ('PEMBELIAN', 0, ?)`,
                    [catatan]
                );

                const id_transaksi = transaksiResult.insertId;
                let totalCents = 0;

                for (const item of normalizedItems) {
                    // Kunci baris barang selama transaksi berlangsung
                    const [barangRows] = await connection.execute(
                        `SELECT id_barang, harga_beli, stok
                        FROM barang
                        WHERE id_barang = ?
                        FOR UPDATE`,
                        [item.id_barang]
                    );

                    if (barangRows.length === 0) {
                        const error = new Error(
                            `Barang dengan ID ${item.id_barang} tidak ditemukan.`
                        );
                        error.statusCode = 404;
                        throw error;
                    }

                    const barang = barangRows[0];
                    const stokLama = Number(barang.stok);
                    const hargaModalLamaCents = Math.round(
                        Number(barang.harga_beli) * 100
                    );

                    if (
                        !Number.isInteger(stokLama) ||
                        stokLama < 0 ||
                        stokLama + item.jumlah > 2147483647
                    ) {
                        const error = new Error(
                            "Jumlah stok melebihi batas yang diperbolehkan."
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    const subtotalCents =
                        item.jumlah * item.harga_satuan;

                    if (
                        !Number.isSafeInteger(subtotalCents) ||
                        totalCents + subtotalCents >
                            Number.MAX_SAFE_INTEGER
                    ) {
                        const error = new Error(
                            "Nilai total transaksi terlalu besar."
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    // Hitung rata-rata modal per unit setelah pembelian
                    const stokBaru = stokLama + item.jumlah;
                    const hargaModalBaruCents = Math.round(
                        (
                            stokLama * hargaModalLamaCents +
                            item.jumlah * item.harga_satuan
                        ) / stokBaru
                    );

                    // Simpan detail transaksi
                    await connection.execute(
                        `INSERT INTO detail_transaksi
                            (
                                id_transaksi,
                                id_barang,
                                jumlah,
                                harga_satuan,
                                modal_satuan,
                                subtotal
                            )
                        VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            id_transaksi,
                            item.id_barang,
                            item.jumlah,
                            item.harga_satuan / 100,
                            item.harga_satuan / 100,
                            subtotalCents / 100
                        ]
                    );

                    // Tambah stok dan perbarui rata-rata modal
                    await connection.execute(
                        `UPDATE barang
                        SET stok = stok + ?,
                            harga_beli = ?
                        WHERE id_barang = ?`,
                        [
                            item.jumlah,
                            hargaModalBaruCents / 100,
                            item.id_barang
                        ]
                    );

                    totalCents += subtotalCents;
                }

                // Simpan total transaksi
                await connection.execute(
                    `UPDATE transaksi
                    SET total = ?
                    WHERE id_transaksi = ?`,
                    [totalCents / 100, id_transaksi]
                );

                await connection.commit();

                return res.status(201).json({
                    message: "Transaksi pembelian berhasil dicatat.",
                    id_transaksi,
                    total: totalCents / 100
                });
            } catch (error) {
                if (connection) {
                    await connection.rollback();
                }

                if (error.statusCode) {
                    return res.status(error.statusCode).json({
                        error: error.message
                    });
                }

                console.error("Gagal mencatat pembelian:", error);

                return res.status(500).json({
                    error: "Transaksi pembelian gagal diproses."
                });
            } finally {
                if (connection) {
                    connection.release();
                }
            }
        });
        app.post("/penjualan", async (req, res) => {
            const { items, catatan = null } = req.body || {};

            if (!Array.isArray(items) || items.length === 0) {
                return res.status(400).json({
                    error: "Transaksi harus memiliki minimal satu barang."
                });
            }

            if (
                catatan !== null &&
                (typeof catatan !== "string" || catatan.length > 255)
            ) {
                return res.status(400).json({
                    error: "Catatan harus berupa teks maksimal 255 karakter."
                });
            }

            const normalizedItems = [];
            const usedIds = new Set();

            for (const item of items) {
                const id_barang = Number(item.id_barang);
                const jumlah = Number(item.jumlah);

                if (
                    !Number.isInteger(id_barang) ||
                    id_barang <= 0 ||
                    !Number.isInteger(jumlah) ||
                    jumlah <= 0
                ) {
                    return res.status(400).json({
                        error: "ID barang atau jumlah penjualan tidak valid."
                    });
                }

                if (usedIds.has(id_barang)) {
                    return res.status(400).json({
                        error: "Barang yang sama tidak boleh muncul dua kali dalam satu transaksi."
                    });
                }

                usedIds.add(id_barang);
                normalizedItems.push({ id_barang, jumlah });
            }

            let connection;

            try {
                connection = await db.getConnection();
                await connection.beginTransaction();

                const [transaksiResult] = await connection.execute(
                    `INSERT INTO transaksi
                        (jenis_transaksi, total, catatan)
                    VALUES ('PENJUALAN', 0, ?)`,
                    [catatan]
                );

                const id_transaksi = transaksiResult.insertId;

                let totalPenjualanCents = 0;
                let totalModalCents = 0;

                for (const item of normalizedItems) {
                    // Kunci baris produk agar stok diperiksa dengan aman.
                    const [barangRows] = await connection.execute(
                        `SELECT id_barang, nama_barang, harga_jual, harga_beli, stok
                        FROM barang
                        WHERE id_barang = ?
                        FOR UPDATE`,
                        [item.id_barang]
                    );

                    if (barangRows.length === 0) {
                        const error = new Error(
                            `Barang dengan ID ${item.id_barang} tidak ditemukan.`
                        );
                        error.statusCode = 404;
                        throw error;
                    }

                    const barang = barangRows[0];
                    const stokSekarang = Number(barang.stok);
                    const hargaJualCents = Math.round(
                        Number(barang.harga_jual) * 100
                    );
                    const modalSatuanCents = Math.round(
                        Number(barang.harga_beli) * 100
                    );

                    if (
                        !Number.isInteger(stokSekarang) ||
                        stokSekarang < 0 ||
                        !Number.isSafeInteger(hargaJualCents) ||
                        hargaJualCents < 0 ||
                        !Number.isSafeInteger(modalSatuanCents) ||
                        modalSatuanCents < 0
                    ) {
                        const error = new Error(
                            `Data stok atau harga untuk ${barang.nama_barang} tidak valid.`
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    if (stokSekarang < item.jumlah) {
                        const error = new Error(
                            `Stok ${barang.nama_barang} tidak mencukupi. Stok tersedia: ${stokSekarang}.`
                        );
                        error.statusCode = 409;
                        throw error;
                    }

                    const subtotalCents =
                        item.jumlah * hargaJualCents;
                    const modalTotalItemCents =
                        item.jumlah * modalSatuanCents;

                    const batasTotalCents = 99999999999999;

                    if (
                        !Number.isSafeInteger(subtotalCents) ||
                        !Number.isSafeInteger(modalTotalItemCents) ||
                        totalPenjualanCents + subtotalCents > batasTotalCents ||
                        totalModalCents + modalTotalItemCents > batasTotalCents
                    ) {
                        const error = new Error(
                            "Nilai transaksi melebihi batas yang diperbolehkan."
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    // Simpan harga jual dan modal pada saat penjualan.
                    await connection.execute(
                        `INSERT INTO detail_transaksi
                            (
                                id_transaksi,
                                id_barang,
                                jumlah,
                                harga_satuan,
                                modal_satuan,
                                subtotal
                            )
                        VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            id_transaksi,
                            item.id_barang,
                            item.jumlah,
                            hargaJualCents / 100,
                            modalSatuanCents / 100,
                            subtotalCents / 100
                        ]
                    );

                    // Kurangi stok setelah pemeriksaan berhasil.
                    await connection.execute(
                        `UPDATE barang
                        SET stok = stok - ?
                        WHERE id_barang = ?`,
                        [item.jumlah, item.id_barang]
                    );

                    totalPenjualanCents += subtotalCents;
                    totalModalCents += modalTotalItemCents;
                }

                await connection.execute(
                    `UPDATE transaksi
                    SET total = ?
                    WHERE id_transaksi = ?`,
                    [totalPenjualanCents / 100, id_transaksi]
                );

                await connection.commit();

                return res.status(201).json({
                    message: "Transaksi penjualan berhasil dicatat.",
                    id_transaksi,
                    total: totalPenjualanCents / 100,
                    total_modal: totalModalCents / 100,
                    keuntungan_kotor:
                        (totalPenjualanCents - totalModalCents) / 100
                });
            } catch (error) {
                if (connection) {
                    try {
                        await connection.rollback();
                    } catch (rollbackError) {
                        console.error(
                            "Gagal membatalkan transaksi:",
                            rollbackError
                        );
                    }
                }

                if (error.statusCode) {
                    return res.status(error.statusCode).json({
                        error: error.message
                    });
                }

                console.error("Gagal mencatat penjualan:", error);

                return res.status(500).json({
                    error: "Transaksi penjualan gagal diproses."
                });
            } finally {
                if (connection) {
                    connection.release();
                }
            }
        });
        app.get("/riwayat-transaksi", async (req, res) => {
            try {
                const [rows] = await db.query(`
                    SELECT
                        t.id_transaksi,
                        t.jenis_transaksi,
                        DATE_FORMAT(
                            t.tanggal_transaksi,
                            '%Y-%m-%d %H:%i:%s'
                        ) AS tanggal_transaksi,
                        t.total AS total_transaksi,
                        t.catatan,
                        dt.id_detail,
                        dt.id_barang,
                        COALESCE(
                            b.nama_barang,
                            CONCAT('Barang #', dt.id_barang)
                        ) AS nama_barang,
                        dt.jumlah,
                        dt.harga_satuan,
                        dt.modal_satuan,
                        dt.subtotal,
                        CASE
                            WHEN t.jenis_transaksi = 'PENJUALAN'
                            THEN (
                                dt.harga_satuan - dt.modal_satuan
                            ) * dt.jumlah
                            ELSE 0
                        END AS keuntungan_kotor
                    FROM transaksi AS t
                    LEFT JOIN detail_transaksi AS dt
                        ON dt.id_transaksi = t.id_transaksi
                    LEFT JOIN barang AS b
                        ON b.id_barang = dt.id_barang
                    ORDER BY
                        t.tanggal_transaksi DESC,
                        t.id_transaksi DESC,
                        dt.id_detail ASC
                `);

                res.json(rows);
            } catch (error) {
                console.error("Gagal mengambil riwayat transaksi:", error);

                res.status(500).json({
                    error: "Gagal mengambil riwayat transaksi."
                });
            }
        });
        app.get("/stok-menipis", async (req, res) => {
            try {
                const [rows] = await db.query(`
                    SELECT
                        id_barang,
                        nama_barang,
                        harga_beli,
                        harga_jual,
                        stok,
                        stok_minimum,
                        GREATEST(
                            (stok_minimum * 2) - stok,
                            0
                        ) AS rekomendasi_pembelian
                    FROM barang
                    WHERE stok <= stok_minimum
                    ORDER BY
                        stok ASC,
                        nama_barang ASC
                `);

                res.json(rows);
            } catch (error) {
                console.error("Gagal mengambil data stok menipis:", error);

                res.status(500).json({
                    error: "Gagal mengambil data stok menipis."
                });
            }
        });
        app.post("/pengeluaran", async (req, res) => {
            const { kategori, keterangan = null, jumlah } = req.body || {};

            const kategoriBersih =
                typeof kategori === "string" ? kategori.trim() : "";

            const keteranganBersih =
                typeof keterangan === "string" ? keterangan.trim() : keterangan;

            const jumlahAngka = Number(jumlah);

            if (
                kategoriBersih.length === 0 ||
                kategoriBersih.length > 100
            ) {
                return res.status(400).json({
                    error: "Kategori wajib diisi, maksimal 100 karakter."
                });
            }

            if (
                keteranganBersih !== null &&
                (
                    typeof keteranganBersih !== "string" ||
                    keteranganBersih.length > 255
                )
            ) {
                return res.status(400).json({
                    error: "Keterangan maksimal 255 karakter."
                });
            }

            if (
                !Number.isFinite(jumlahAngka) ||
                jumlahAngka <= 0 ||
                jumlahAngka > 90000000000000
            ) {
                return res.status(400).json({
                    error: "Jumlah pengeluaran harus lebih besar dari nol."
                });
            }

            const jumlahSen = Math.round(jumlahAngka * 100);

            if (!Number.isSafeInteger(jumlahSen) || jumlahSen <= 0) {
                return res.status(400).json({
                    error: "Nilai pengeluaran tidak valid."
                });
            }

            try {
                const [result] = await db.execute(
                    `INSERT INTO pengeluaran
                        (kategori, keterangan, jumlah)
                    VALUES (?, ?, ?)`,
                    [
                        kategoriBersih,
                        keteranganBersih || null,
                        jumlahSen / 100
                    ]
                );

                return res.status(201).json({
                    message: "Pengeluaran berhasil dicatat.",
                    id_pengeluaran: result.insertId,
                    kategori: kategoriBersih,
                    jumlah: jumlahSen / 100
                });
            } catch (error) {
                console.error("Gagal menyimpan pengeluaran:", error);

                return res.status(500).json({
                    error: "Pengeluaran gagal disimpan."
                });
            }
        });
        app.get("/dashboard", async (req, res) => {
                    try {
                        // Ringkasan persediaan saat ini.
                        const [barangRows] = await db.query(`
                            SELECT
                                COUNT(*) AS jumlah_jenis_barang,
                                COALESCE(SUM(stok), 0) AS total_unit_stok,
                                COALESCE(
                                    SUM(stok * harga_beli),
                                    0
                                ) AS nilai_modal_persediaan,
                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN stok <= stok_minimum THEN 1
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS jumlah_barang_stok_rendah
                            FROM barang
                        `);

                        // Total transaksi pembelian dan penjualan.
                        // Tanggal mengikuti tanggal pada server database.
                        const [transaksiRows] = await db.query(`
                            SELECT
                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN jenis_transaksi = 'PEMBELIAN'
                                            AND DATE(tanggal_transaksi) = CURDATE()
                                            THEN total
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS pembelian_hari_ini,

                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN jenis_transaksi = 'PENJUALAN'
                                            AND DATE(tanggal_transaksi) = CURDATE()
                                            THEN total
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS penjualan_hari_ini,

                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN jenis_transaksi = 'PEMBELIAN'
                                            AND YEAR(tanggal_transaksi) = YEAR(CURDATE())
                                            AND MONTH(tanggal_transaksi) = MONTH(CURDATE())
                                            THEN total
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS pembelian_bulan_ini,

                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN jenis_transaksi = 'PENJUALAN'
                                            AND YEAR(tanggal_transaksi) = YEAR(CURDATE())
                                            AND MONTH(tanggal_transaksi) = MONTH(CURDATE())
                                            THEN total
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS penjualan_bulan_ini
                            FROM transaksi
                        `);

                        // Keuntungan kotor dihitung dari detail penjualan.
                        const [keuntunganRows] = await db.query(`
                            SELECT
                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN DATE(t.tanggal_transaksi) = CURDATE()
                                            THEN (dt.harga_satuan - dt.modal_satuan)
                                                * dt.jumlah
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS keuntungan_kotor_hari_ini,

                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN YEAR(t.tanggal_transaksi) = YEAR(CURDATE())
                                            AND MONTH(t.tanggal_transaksi) = MONTH(CURDATE())
                                            THEN (dt.harga_satuan - dt.modal_satuan)
                                                * dt.jumlah
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS keuntungan_kotor_bulan_ini
                            FROM transaksi AS t
                            INNER JOIN detail_transaksi AS dt
                                ON dt.id_transaksi = t.id_transaksi
                            WHERE t.jenis_transaksi = 'PENJUALAN'
                        `);

                        // Pengeluaran operasional, tidak termasuk pembelian barang dagangan.
                        const [pengeluaranRows] = await db.query(`
                            SELECT
                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN DATE(tanggal_pengeluaran) = CURDATE()
                                            THEN jumlah
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS pengeluaran_hari_ini,

                                COALESCE(
                                    SUM(
                                        CASE
                                            WHEN YEAR(tanggal_pengeluaran) = YEAR(CURDATE())
                                            AND MONTH(tanggal_pengeluaran) = MONTH(CURDATE())
                                            THEN jumlah
                                            ELSE 0
                                        END
                                    ),
                                    0
                                ) AS pengeluaran_bulan_ini
                            FROM pengeluaran
                        `);

                        const barang = barangRows[0];
                        const transaksi = transaksiRows[0];
                        const keuntungan = keuntunganRows[0];
                        const pengeluaran = pengeluaranRows[0];

                        const keuntunganBersihHariIni =
                            Number(keuntungan.keuntungan_kotor_hari_ini) -
                            Number(pengeluaran.pengeluaran_hari_ini);

                        const keuntunganBersihBulanIni =
                            Number(keuntungan.keuntungan_kotor_bulan_ini) -
                            Number(pengeluaran.pengeluaran_bulan_ini);

                        return res.json({
                            persediaan: barang,
                            transaksi,
                            keuntungan: {
                                ...keuntungan,
                                keuntungan_bersih_hari_ini: keuntunganBersihHariIni,
                                keuntungan_bersih_bulan_ini: keuntunganBersihBulanIni
                            },
                            pengeluaran
                        });
                    } catch (error) {
                        console.error("Gagal mengambil data dashboard:", error);

                        return res.status(500).json({
                            error: "Gagal mengambil data dashboard."
                        });
                    }
                });

                app.use((req, res) => {
                    app.use((req, res) => {
                    console.log("404 TERTANGKAP:", req.method, req.path);
                    const apiPrefixes = [
                        "/barang",
                        "/transaksi",
                        "/riwayat-transaksi",
                        "/pembelian",
                        "/penjualan",
                        "/stok-menipis",
                        "/pengeluaran",
                        "/dashboard"
                    ];

            if (
                apiPrefixes.some(
                    prefix =>
                        req.path === prefix ||
                        req.path.startsWith(prefix + "/")
                )
            ) {
                return res.status(404).json({
                    error: `Endpoint API tidak ditemukan: ${req.method} ${req.path}`
                });
            }

            return res.status(404).send("Halaman tidak ditemukan.");
        });
        app.listen(PORT, "0.0.0.0", () => {
            console.log(`WarungDB berjalan di port ${PORT}`);
        });
    } catch (error) {
        console.error("Gagal terhubung ke MySQL:", error.message);
        process.exit(1);
    }
}

startServer();