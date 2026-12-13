"use strict";

const crypto = require("crypto");
const { promisify } = require("util");

const scryptAsync = promisify(crypto.scrypt);
const SESSION_COOKIE = "warungdb_session";
const SESSION_DURATION_SECONDS = 12 * 60 * 60;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 30;
const API_PREFIXES = [
    "/barang",
    "/transaksi",
    "/pengeluaran",
    "/pembelian",
    "/penjualan",
    "/riwayat-transaksi",
    "/stok-menipis",
    "/dashboard"
];

function safeStringEqual(left, right) {
    const a = Buffer.from(String(left));
    const b = Buffer.from(String(right));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function hashPassword(password) {
    if (typeof password !== "string" || password.length < 12) {
        throw new Error("Password administrator harus memiliki minimal 12 karakter.");
    }

    const salt = crypto.randomBytes(16);
    const key = await scryptAsync(password, salt, 64, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024
    });

    return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

async function verifyPassword(password, storedHash) {
    if (typeof password !== "string" || typeof storedHash !== "string") {
        return false;
    }

    const parts = storedHash.split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") {
        return false;
    }

    const saltHex = parts[1];
    const keyHex = parts[2];
    if (!/^[a-f0-9]{32}$/i.test(saltHex) || !/^[a-f0-9]{128}$/i.test(keyHex)) {
        return false;
    }

    const expected = Buffer.from(keyHex, "hex");
    const actual = await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024
    });

    return crypto.timingSafeEqual(expected, actual);
}

function readCookie(req, name) {
    const header = req.headers && req.headers.cookie;
    if (!header) return null;

    for (const part of header.split(";")) {
        const separator = part.indexOf("=");
        if (separator === -1) continue;
        const key = part.slice(0, separator).trim();
        if (key === name) {
            const value = part.slice(separator + 1).trim();
            try {
                return decodeURIComponent(value);
            } catch {
                return null;
            }
        }
    }
    return null;
}

function isApiPath(pathname) {
    return API_PREFIXES.some(
        prefix => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
}

function createAuth({
    adminUsername,
    adminPasswordHash,
    sessionSecret,
    secureCookies = false
}) {
    if (!adminUsername || !adminPasswordHash || !sessionSecret) {
        throw new Error(
            "Autentikasi belum dikonfigurasi. Isi ADMIN_USERNAME, ADMIN_PASSWORD_HASH, dan SESSION_SECRET."
        );
    }
    if (String(sessionSecret).length < 32) {
        throw new Error("SESSION_SECRET harus memiliki minimal 32 karakter.");
    }

    const activeSessions = new Map();
    const loginAttempts = new Map();

    function sign(payload) {
        const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
        const signature = crypto
            .createHmac("sha256", sessionSecret)
            .update(encoded)
            .digest("base64url");
        return `${encoded}.${signature}`;
    }

    function getSession(req) {
        const token = readCookie(req, SESSION_COOKIE);
        if (!token) return null;

        const separator = token.lastIndexOf(".");
        if (separator < 1) return null;

        const encoded = token.slice(0, separator);
        const suppliedSignature = token.slice(separator + 1);
        const expectedSignature = crypto
            .createHmac("sha256", sessionSecret)
            .update(encoded)
            .digest("base64url");

        if (!safeStringEqual(suppliedSignature, expectedSignature)) return null;

        let payload;
        try {
            payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
        } catch {
            return null;
        }

        if (
            !payload ||
            typeof payload.sid !== "string" ||
            typeof payload.exp !== "number" ||
            payload.exp <= Math.floor(Date.now() / 1000)
        ) {
            return null;
        }

        const active = activeSessions.get(payload.sid);
        if (!active || active.exp !== payload.exp) return null;
        return { sid: payload.sid, username: active.username, exp: active.exp };
    }

    function setSessionCookie(res, token) {
        const attributes = [
            `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
            "Path=/",
            "HttpOnly",
            "SameSite=Strict",
            `Max-Age=${SESSION_DURATION_SECONDS}`
        ];
        if (secureCookies) attributes.push("Secure");
        res.setHeader("Set-Cookie", attributes.join("; "));
    }

    function clearSessionCookie(res) {
        const attributes = [
            `${SESSION_COOKIE}=`,
            "Path=/",
            "HttpOnly",
            "SameSite=Strict",
            "Max-Age=0"
        ];
        if (secureCookies) attributes.push("Secure");
        res.setHeader("Set-Cookie", attributes.join("; "));
    }

    function getAttemptState(key) {
        const now = Date.now();
        const state = loginAttempts.get(key);
        if (!state || now - state.startedAt > RATE_LIMIT_WINDOW_MS) {
            const fresh = { startedAt: now, count: 0 };
            loginAttempts.set(key, fresh);
            return fresh;
        }
        return state;
    }

    async function login(req, res) {
        const ip = String(req.ip || (req.socket && req.socket.remoteAddress) || "unknown");
        const attempt = getAttemptState(ip);
        if (attempt.count >= MAX_LOGIN_ATTEMPTS) {
            return res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." });
        }

        const username = req.body && typeof req.body.username === "string"
            ? req.body.username.trim()
            : "";
        const password = req.body && typeof req.body.password === "string"
            ? req.body.password
            : "";

        if (!username || !password || username.length > 100 || password.length > 200) {
            attempt.count += 1;
            return res.status(400).json({ error: "Masukkan username dan password." });
        }

        let passwordMatches = false;
        try {
            // Always verify the password hash, even when the username is incorrect.
            passwordMatches = await verifyPassword(password, adminPasswordHash);
        } catch (error) {
            console.error("Verifikasi password gagal:", error.message);
            return res.status(500).json({ error: "Login tidak dapat diproses saat ini." });
        }

        if (!safeStringEqual(username, adminUsername) || !passwordMatches) {
            attempt.count += 1;
            return res.status(401).json({ error: "Username atau password tidak sesuai." });
        }

        loginAttempts.delete(ip);
        const now = Math.floor(Date.now() / 1000);
        const sid = crypto.randomBytes(32).toString("hex");
        const exp = now + SESSION_DURATION_SECONDS;

        // Server-side session registry allows logout to invalidate the session immediately.
        activeSessions.set(sid, { username: adminUsername, exp });
        const token = sign({ sid, exp });
        setSessionCookie(res, token);
        return res.json({ message: "Login berhasil." });
    }

    function logout(req, res) {
        const session = getSession(req);
        if (session) activeSessions.delete(session.sid);
        clearSessionCookie(res);
        return res.json({ message: "Logout berhasil." });
    }

    function session(req, res) {
        const current = getSession(req);
        if (!current) {
            return res.json({ authenticated: false });
        }
        return res.json({ authenticated: true, username: current.username });
    }

    function requireAuthentication(req, res, next) {
        const publicPaths = new Set([
            "/login",
            "/login.html",
            "/login.css",
            "/login.js",
            "/style.css",
            "/favicon.ico"
        ]);

        if (publicPaths.has(req.path)) return next();

        const current = getSession(req);
        if (current) {
            req.warungUser = { username: current.username };
            return next();
        }

        if (isApiPath(req.path) || req.path.startsWith("/api/")) {
            return res.status(401).json({ error: "Sesi berakhir. Silakan login kembali." });
        }

        return res.redirect(302, "/login.html");
    }

    return {
        login,
        logout,
        session,
        requireAuthentication
    };
}

module.exports = {
    createAuth,
    hashPassword,
    verifyPassword
};
