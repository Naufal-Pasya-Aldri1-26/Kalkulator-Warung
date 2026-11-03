"use strict";

// Pastikan elemen halaman login sudah tersedia sebelum memasang event.
const form = document.getElementById("login-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const message = document.getElementById("login-message");
const submitButton = document.getElementById("submit-button");
const togglePasswordButton = document.getElementById("toggle-password");

function showMessage(text, type = "error") {
    if (!message) return;
    message.textContent = text;
    message.classList.toggle("message-error", type === "error");
    message.classList.toggle("message-success", type === "success");
}

function setLoading(loading) {
    if (!submitButton) return;
    submitButton.disabled = loading;
    const label = submitButton.querySelector(".button-label");
    if (label) label.textContent = loading ? "Memeriksa..." : "Masuk";
}

// Jika ID HTML tidak cocok, tampilkan sebabnya di console, bukan gagal diam-diam.
if (!form || !usernameInput || !passwordInput || !message || !submitButton || !togglePasswordButton) {
    console.error("Halaman login tidak lengkap. Periksa ID login-form, username, password, login-message, submit-button, dan toggle-password di login.html.");
    if (message) showMessage("Halaman login belum terpasang dengan benar. Muat ulang halaman atau hubungi administrator.");
} else {
    togglePasswordButton.addEventListener("click", () => {
        const showPassword = passwordInput.type === "password";
        passwordInput.type = showPassword ? "text" : "password";
        togglePasswordButton.setAttribute("aria-pressed", String(showPassword));
        togglePasswordButton.setAttribute(
            "aria-label",
            showPassword ? "Sembunyikan password" : "Tampilkan password"
        );
        passwordInput.focus();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        showMessage("");

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        if (!username || !password) {
            showMessage("Masukkan username dan password terlebih dahulu.");
            (!username ? usernameInput : passwordInput).focus();
            return;
        }

        setLoading(true);
        try {
            const response = await fetch("/auth/login", {
                method: "POST",
                credentials: "same-origin",
                cache: "no-store",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({ username, password })
            });

            const contentType = response.headers.get("content-type") || "";
            let result = {};
            if (contentType.includes("application/json")) {
                result = await response.json();
            }

            if (!response.ok) {
                if (response.status === 401) {
                    throw new Error(result.error || "Username atau password tidak sesuai.");
                }
                if (response.status === 404) {
                    throw new Error("Endpoint login tidak ditemukan. Periksa pemasangan route /auth/login pada server.js.");
                }
                if (response.status >= 500) {
                    throw new Error(result.error || "Terjadi kesalahan pada server. Periksa log hosting.");
                }
                throw new Error(result.error || `Login gagal (HTTP ${response.status}).`);
            }

            if (!result.authenticated && !result.success) {
                // Endpoint yang benar mengembalikan respons JSON setelah login berhasil.
                // Jika format respons server berbeda, jangan mengarahkan pengguna secara keliru.
                if (!contentType.includes("application/json")) {
                    throw new Error("Respons server tidak dikenali. Periksa route /auth/login.");
                }
            }

            passwordInput.value = "";
            window.location.assign("/");
        } catch (error) {
            console.error("Login gagal:", error);
            if (error instanceof TypeError) {
                showMessage("Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.");
            } else {
                showMessage(error.message || "Login gagal. Silakan coba kembali.");
            }
            passwordInput.focus();
            passwordInput.select();
        } finally {
            setLoading(false);
        }
    });

    // Periksa sesi sebelumnya. Kegagalan pemeriksaan ini tidak menghalangi login.
    (async () => {
        try {
            const response = await fetch("/auth/session", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
                headers: { "Accept": "application/json" }
            });
            if (!response.ok) return;
            const result = await response.json();
            if (result.authenticated) window.location.replace("/");
        } catch (error) {
            console.warn("Pemeriksaan sesi dilewati:", error);
        }
    })();
}
