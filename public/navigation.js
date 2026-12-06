(() => {
    const nav = document.getElementById("menu-utama");
    if (!nav) return;

    const icon = (paths) => `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
             stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
             stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

    const icons = {
        dashboard: icon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
        items: icon('<path d="m12 3 8.5 4.7v8.6L12 21l-8.5-4.7V7.7L12 3Z"/><path d="m3.8 7.8 8.2 4.6 8.2-4.6M12 12.4V21"/>'),
        inbound: icon('<path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 16v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/>'),
        cashier: icon('<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h2l2.7 12.3a2 2 0 0 0 2 1.6h9.5a2 2 0 0 0 1.9-1.5L22 8H5"/>'),
        history: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/><path d="M3 4v4h4"/>'),
        alert: icon('<path d="m10.3 4.5-7 12.1A1.6 1.6 0 0 0 4.7 19h14.6a1.6 1.6 0 0 0 1.4-2.4l-7-12.1a1.9 1.9 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3h.01"/>'),
        wallet: icon('<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/><path d="M6 5V3h12v2"/>')
    };

    const links = [
        { label: "Dashboard", href: "dashboard.html", icon: icons.dashboard },
        { label: "Data Barang", href: "index.html", icon: icons.items },
        { label: "Stok Masuk", href: "stok-masuk.html", icon: icons.inbound },
        { label: "Penjualan / Kasir", href: "penjualan.html", icon: icons.cashier },
        { label: "Riwayat Transaksi", href: "riwayat.html", icon: icons.history },
        { label: "Perlu Restok", href: "stok-menipis.html", icon: icons.alert },
        { label: "Pengeluaran", href: "pengeluaran.html", icon: icons.wallet },
        { label: "Laporan Keuangan", href: "laporan-keuangan.html", icon: icons.wallet },
        { label: "Stok Opname", href: "stok-opname.html", icon: icons.wallet },
        { label: "Riwayat Stok", href: "riwayat-stok.html", icon: icons.history },
        { label: "Backup Data", href: "backup.html", icon: icons.history }
    ];

    const current = location.pathname.split("/").pop() || "index.html";
    nav.className = "app-sidebar";
    nav.replaceChildren();

    const brand = document.createElement("a");
    brand.className = "sidebar-brand";
    brand.href = "index.html";
    brand.setAttribute("aria-label", "WarungDB — Data Barang");
    brand.innerHTML = `
        <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="28" height="28" fill="none"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round"
                 stroke-linejoin="round">
                <path d="M5 13 7 5h18l2 8"/><path d="M4 13h24v14H4z"/>
                <path d="M11 27v-8h10v8M4 13a4 4 0 0 0 8 0 4 4 0 0 0 8 0 4 4 0 0 0 8 0"/>
            </svg>
        </span>
        <span class="brand-copy"><strong>WarungDB</strong><small>Manajemen warung</small></span>`;

    const menuLabel = document.createElement("div");
    menuLabel.className = "sidebar-section-label";
    menuLabel.textContent = "MENU UTAMA";

    nav.append(brand, menuLabel);

    for (const item of links) {
        const link = document.createElement("a");
        link.className = "nav-link";
        link.href = item.href;
        link.innerHTML = `<span class="nav-icon" aria-hidden="true">${item.icon}</span><span class="nav-text"></span>`;
        link.querySelector(".nav-text").textContent = item.label;
        link.style.whiteSpace = "nowrap";
        if (current === item.href || (current === "" && item.href === "index.html")) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        }
        nav.appendChild(link);
    }

    const footer = document.createElement("div");
    footer.className = "sidebar-footer";
    footer.innerHTML = '<span class="sidebar-footer-mark" aria-hidden="true">✓</span><span><strong>Warung lebih tertata</strong><small>Stok · transaksi · biaya</small></span>';
    nav.appendChild(footer);

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "sidebar-logout";
    logoutButton.innerHTML = `
        <span class="nav-icon" aria-hidden="true">
            ${icon('<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>')}
        </span>
        <span class="nav-text">Keluar</span>`;

    logoutButton.addEventListener("click", async () => {
        if (logoutButton.disabled) return;
        logoutButton.disabled = true;
        logoutButton.querySelector(".nav-text").textContent = "Keluar...";

        try {
            const response = await fetch("/auth/logout", {
                method: "POST",
                credentials: "same-origin",
                headers: { Accept: "application/json" }
            });
            if (!response.ok) throw new Error("Logout gagal.");
            window.location.replace("/login.html");
        } catch {
            logoutButton.disabled = false;
            logoutButton.querySelector(".nav-text").textContent = "Coba keluar lagi";
        }
    });

    nav.appendChild(logoutButton);
})();
