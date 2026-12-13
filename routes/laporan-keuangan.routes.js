"use strict";

function isValidDateOnly(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function roundMoney(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

module.exports = function registerFinancialReportRoutes(app, db) {
    app.get("/api/laporan-keuangan", async (req, res) => {
        const { mulai, akhir } = req.query;
        if (!isValidDateOnly(mulai) || !isValidDateOnly(akhir) || mulai > akhir) {
            return res.status(400).json({ error: "Tanggal mulai dan akhir harus valid, dengan tanggal mulai tidak melewati tanggal akhir." });
        }
        const days = (Date.parse(`${akhir}T00:00:00Z`) - Date.parse(`${mulai}T00:00:00Z`)) / 86400000;
        if (days > 1095) return res.status(400).json({ error: "Rentang laporan maksimal tiga tahun." });

        let tahap = "menyiapkan laporan";
        try {
            tahap = "menghitung ringkasan transaksi";
            const summaryResult = await db.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN jenis_transaksi = 'PENJUALAN' THEN total ELSE 0 END), 0) AS total_penjualan,
                    COALESCE(SUM(CASE WHEN jenis_transaksi = 'PEMBELIAN' THEN total ELSE 0 END), 0) AS total_pembelian,
                    COUNT(*) FILTER (WHERE jenis_transaksi = 'PENJUALAN') AS jumlah_penjualan,
                    COUNT(*) FILTER (WHERE jenis_transaksi = 'PEMBELIAN') AS jumlah_pembelian
                FROM transaksi WHERE tanggal_transaksi::date BETWEEN $1::date AND $2::date
            `, [mulai, akhir]);

            tahap = "menghitung modal barang terjual";
            const costResult = await db.query(`
                SELECT COALESCE(SUM(dt.modal_satuan * dt.jumlah), 0) AS modal_barang_terjual
                FROM detail_transaksi dt
                INNER JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
                WHERE t.jenis_transaksi = 'PENJUALAN'
                  AND t.tanggal_transaksi::date BETWEEN $1::date AND $2::date
            `, [mulai, akhir]);

            tahap = "menghitung pengeluaran";
            const expenseResult = await db.query(`
                SELECT COALESCE(SUM(jumlah), 0) AS total_pengeluaran, COUNT(*) AS jumlah_pengeluaran
                FROM pengeluaran WHERE tanggal_pengeluaran::date BETWEEN $1::date AND $2::date
            `, [mulai, akhir]);

            tahap = "mengelompokkan transaksi harian";
            const dailyTransactionResult = await db.query(`
                SELECT to_char(tanggal_transaksi::date, 'YYYY-MM-DD') AS tanggal,
                    COALESCE(SUM(total) FILTER (WHERE jenis_transaksi = 'PENJUALAN'), 0) AS penjualan,
                    COALESCE(SUM(total) FILTER (WHERE jenis_transaksi = 'PEMBELIAN'), 0) AS pembelian
                FROM transaksi WHERE tanggal_transaksi::date BETWEEN $1::date AND $2::date
                GROUP BY tanggal_transaksi::date ORDER BY tanggal_transaksi::date
            `, [mulai, akhir]);

            tahap = "menghitung laba kotor harian";
            const dailyProfitResult = await db.query(`
                SELECT to_char(t.tanggal_transaksi::date, 'YYYY-MM-DD') AS tanggal,
                    COALESCE(SUM((dt.harga_satuan - dt.modal_satuan) * dt.jumlah), 0) AS laba_kotor
                FROM transaksi t INNER JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
                WHERE t.jenis_transaksi = 'PENJUALAN'
                  AND t.tanggal_transaksi::date BETWEEN $1::date AND $2::date
                GROUP BY t.tanggal_transaksi::date ORDER BY t.tanggal_transaksi::date
            `, [mulai, akhir]);

            tahap = "mengelompokkan pengeluaran harian";
            const dailyExpenseResult = await db.query(`
                SELECT to_char(tanggal_pengeluaran::date, 'YYYY-MM-DD') AS tanggal, COALESCE(SUM(jumlah), 0) AS pengeluaran
                FROM pengeluaran WHERE tanggal_pengeluaran::date BETWEEN $1::date AND $2::date
                GROUP BY tanggal_pengeluaran::date ORDER BY tanggal_pengeluaran::date
            `, [mulai, akhir]);

            tahap = "mengelompokkan transaksi bulanan";
            const monthlyTransactionResult = await db.query(`
                SELECT to_char(date_trunc('month', tanggal_transaksi), 'YYYY-MM') AS bulan,
                    COALESCE(SUM(total) FILTER (WHERE jenis_transaksi = 'PENJUALAN'), 0) AS penjualan,
                    COALESCE(SUM(total) FILTER (WHERE jenis_transaksi = 'PEMBELIAN'), 0) AS pembelian
                FROM transaksi WHERE tanggal_transaksi::date BETWEEN $1::date AND $2::date
                GROUP BY date_trunc('month', tanggal_transaksi) ORDER BY date_trunc('month', tanggal_transaksi)
            `, [mulai, akhir]);

            tahap = "menghitung laba kotor bulanan";
            const monthlyProfitResult = await db.query(`
                SELECT to_char(date_trunc('month', t.tanggal_transaksi), 'YYYY-MM') AS bulan,
                    COALESCE(SUM((dt.harga_satuan - dt.modal_satuan) * dt.jumlah), 0) AS laba_kotor
                FROM transaksi t INNER JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
                WHERE t.jenis_transaksi = 'PENJUALAN'
                  AND t.tanggal_transaksi::date BETWEEN $1::date AND $2::date
                GROUP BY date_trunc('month', t.tanggal_transaksi) ORDER BY date_trunc('month', t.tanggal_transaksi)
            `, [mulai, akhir]);

            tahap = "mengelompokkan pengeluaran bulanan";
            const monthlyExpenseResult = await db.query(`
                SELECT to_char(date_trunc('month', tanggal_pengeluaran), 'YYYY-MM') AS bulan, COALESCE(SUM(jumlah), 0) AS pengeluaran
                FROM pengeluaran WHERE tanggal_pengeluaran::date BETWEEN $1::date AND $2::date
                GROUP BY date_trunc('month', tanggal_pengeluaran) ORDER BY date_trunc('month', tanggal_pengeluaran)
            `, [mulai, akhir]);

            tahap = "menghitung peringkat barang";
            const productResult = await db.query(`
                SELECT b.id_barang, b.nama_barang, COALESCE(SUM(dt.jumlah), 0) AS jumlah_terjual,
                    COALESCE(SUM(dt.subtotal), 0) AS omzet,
                    COALESCE(SUM(dt.modal_satuan * dt.jumlah), 0) AS modal_terjual,
                    COALESCE(SUM((dt.harga_satuan - dt.modal_satuan) * dt.jumlah), 0) AS laba_kotor
                FROM detail_transaksi dt
                INNER JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
                INNER JOIN barang b ON b.id_barang = dt.id_barang
                WHERE t.jenis_transaksi = 'PENJUALAN'
                  AND t.tanggal_transaksi::date BETWEEN $1::date AND $2::date
                GROUP BY b.id_barang, b.nama_barang
                ORDER BY laba_kotor DESC, jumlah_terjual DESC LIMIT 10
            `, [mulai, akhir]);

            const summary = summaryResult.rows[0] || {};
            const modalTerjual = Number(costResult.rows[0]?.modal_barang_terjual || 0);
            const totalPengeluaran = Number(expenseResult.rows[0]?.total_pengeluaran || 0);
            const totalPenjualan = Number(summary.total_penjualan || 0);
            const labaKotor = totalPenjualan - modalTerjual;

            const byDate = new Map();
            const getDay = date => {
                if (!byDate.has(date)) byDate.set(date, { tanggal: date, penjualan: 0, pembelian: 0, laba_kotor: 0, pengeluaran: 0, laba_bersih: 0 });
                return byDate.get(date);
            };
            for (const row of dailyTransactionResult.rows) {
                const day = getDay(row.tanggal);
                day.penjualan = Number(row.penjualan || 0);
                day.pembelian = Number(row.pembelian || 0);
            }
            for (const row of dailyProfitResult.rows) getDay(row.tanggal).laba_kotor = Number(row.laba_kotor || 0);
            for (const row of dailyExpenseResult.rows) getDay(row.tanggal).pengeluaran = Number(row.pengeluaran || 0);
            const daily = [...byDate.values()].sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map(day => ({
                ...day, laba_bersih: roundMoney(day.laba_kotor - day.pengeluaran)
            }));

            const byMonth = new Map();
            const getMonth = month => {
                if (!byMonth.has(month)) byMonth.set(month, { bulan: month, penjualan: 0, pembelian: 0, laba_kotor: 0, pengeluaran: 0, laba_bersih: 0 });
                return byMonth.get(month);
            };
            for (const row of monthlyTransactionResult.rows) {
                const month = getMonth(row.bulan);
                month.penjualan = Number(row.penjualan || 0);
                month.pembelian = Number(row.pembelian || 0);
            }
            for (const row of monthlyProfitResult.rows) getMonth(row.bulan).laba_kotor = Number(row.laba_kotor || 0);
            for (const row of monthlyExpenseResult.rows) getMonth(row.bulan).pengeluaran = Number(row.pengeluaran || 0);
            const monthly = [...byMonth.values()].sort((a, b) => a.bulan.localeCompare(b.bulan)).map(month => ({
                ...month, laba_bersih: roundMoney(month.laba_kotor - month.pengeluaran)
            }));

            return res.json({
                periode: { mulai, akhir },
                ringkasan: {
                    total_penjualan: roundMoney(totalPenjualan),
                    total_pembelian: roundMoney(summary.total_pembelian),
                    modal_barang_terjual: roundMoney(modalTerjual),
                    laba_kotor: roundMoney(labaKotor),
                    total_pengeluaran: roundMoney(totalPengeluaran),
                    laba_bersih: roundMoney(labaKotor - totalPengeluaran),
                    jumlah_penjualan: Number(summary.jumlah_penjualan || 0),
                    jumlah_pembelian: Number(summary.jumlah_pembelian || 0),
                    jumlah_pengeluaran: Number(expenseResult.rows[0]?.jumlah_pengeluaran || 0)
                },
                harian: daily,
                bulanan: monthly,
                barang_teratas: productResult.rows.map(row => ({
                    id_barang: Number(row.id_barang),
                    nama_barang: row.nama_barang,
                    jumlah_terjual: Number(row.jumlah_terjual || 0),
                    omzet: roundMoney(row.omzet),
                    modal_terjual: roundMoney(row.modal_terjual),
                    laba_kotor: roundMoney(row.laba_kotor)
                }))
            });
        } catch (error) {
            console.error("Laporan keuangan gagal dibuat pada tahap:", tahap, {
                code: error.code, message: error.message
            });
            const response = {
                error: `Laporan keuangan gagal pada tahap: ${tahap}. Periksa terminal server untuk detailnya.`,
                code: error.code || "REPORT_QUERY_FAILED"
            };
            if (process.env.NODE_ENV !== "production") response.detail = error.message;
            return res.status(500).json(response);
        }
    });
};
