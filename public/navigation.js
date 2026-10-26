(() => {
    const nav = document.getElementById("menu-utama");
    if (!nav) return;

    const links = [
        ["Data Barang", "index.html"],
        ["Dashboard", "dashboard.html"],
        ["Stok Masuk", "stok-masuk.html"],
        ["Penjualan / Kasir", "penjualan.html"],
        ["Riwayat Transaksi", "riwayat.html"],
        ["Stok Menipis", "stok-menipis.html"],
        ["Pengeluaran", "pengeluaran.html"]
    ];

    nav.replaceChildren();
    Object.assign(nav.style, {
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "8px 16px",
        margin: "16px 0 22px",
        padding: "0",
        lineHeight: "1.6"
    });

    const current = location.pathname.split("/").pop() || "index.html";

    for (const [label, href] of links) {
        const a = document.createElement("a");
        a.href = href;
        a.textContent = label;
        a.style.whiteSpace = "nowrap";
        if (current === href) {
            a.setAttribute("aria-current", "page");
            a.style.fontWeight = "700";
            a.style.textDecoration = "none";
            a.style.color = "#174e38";
        }
        nav.appendChild(a);
    }
})();
