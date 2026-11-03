"use strict";

const crypto = require("crypto");
const readline = require("readline");
const { hashPassword } = require("../auth");

function askVisible(question) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    return new Promise(resolve => rl.question(question, answer => {
        rl.close();
        resolve(answer.trim());
    }));
}

function askHidden(question) {
    return new Promise((resolve, reject) => {
        if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
            return reject(new Error("Jalankan skrip ini langsung di terminal interaktif agar password tidak ditampilkan."));
        }

        const stdin = process.stdin;
        let value = "";
        process.stdout.write(question);
        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding("utf8");

        function cleanup() {
            stdin.removeListener("data", onData);
            stdin.setRawMode(false);
            stdin.pause();
            process.stdout.write("\n");
        }

        function onData(chunk) {
            for (const character of chunk) {
                if (character === "\u0003") {
                    cleanup();
                    process.exit(130);
                }
                if (character === "\r" || character === "\n") {
                    cleanup();
                    resolve(value);
                    return;
                }
                if (character === "\u0008" || character === "\u007f") {
                    value = value.slice(0, -1);
                    continue;
                }
                if (character >= " ") value += character;
            }
        }

        stdin.on("data", onData);
    });
}

async function main() {
    const username = await askVisible("Username administrator: ");
    if (!username || username.length > 100) {
        throw new Error("Username harus berisi 1–100 karakter.");
    }

    const password = await askHidden("Password administrator (minimal 12 karakter): ");
    const confirmation = await askHidden("Ulangi password: ");
    if (password !== confirmation) throw new Error("Password tidak sama.");

    const passwordHash = await hashPassword(password);
    const sessionSecret = crypto.randomBytes(48).toString("hex");

    console.log("\nSalin tiga baris berikut ke environment variables lokal dan hosting:");
    console.log(`ADMIN_USERNAME=${username}`);
    console.log(`ADMIN_PASSWORD_HASH=${passwordHash}`);
    console.log(`SESSION_SECRET=${sessionSecret}`);
    console.log("\nSimpan rahasia ini di .env/Environment Variables, jangan commit ke GitHub.");
}

main().catch(error => {
    console.error("\nGagal menyiapkan akun administrator:", error.message);
    process.exitCode = 1;
});
