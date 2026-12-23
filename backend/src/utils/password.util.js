import {
    randomBytes,
    scrypt,
    timingSafeEqual,
} from "node:crypto";

import { promisify } from "node:util";

// Chuyển scrypt sang dạng hỗ trợ async/await
const scryptAsync = promisify(scrypt);

// Cấu hình thuật toán scrypt phiên bản 1
const SCRYPT_V1 = Object.freeze({
    N: 2 ** 15,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
});

// Định dạng chuỗi mật khẩu đã băm
const HASH_PATTERN = /^scrypt\$v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

/**
 * Băm mật khẩu trước khi lưu vào Database
 */
export async function hashPassword(password) {
    if (typeof password !== "string" || password.length === 0) {
        throw new TypeError("Mật khẩu phải là chuỗi khác rỗng");
    }

    // Tạo salt ngẫu nhiên
    const salt = randomBytes(16);

    // Băm mật khẩu
    const hash = await scryptAsync(
        password,
        salt,
        64,
        SCRYPT_V1
    );

    // Ghép thuật toán, phiên bản, salt và hash
    return [
        "scrypt",
        "v1",
        salt.toString("hex"),
        hash.toString("hex"),
    ].join("$");
}

/**
 * Xác minh mật khẩu
 */
export async function verifyPassword(password, passwordHash) {
    if (
        typeof password !== "string" ||
        password.length === 0 ||
        typeof passwordHash !== "string"
    ) {
        return false;
    }

    // Kiểm tra định dạng chuỗi mật khẩu đã lưu
    const match = HASH_PATTERN.exec(passwordHash);

    if (!match) {
        return false;
    }

    // Lấy salt và hash từ Database
    const salt = Buffer.from(match[1], "hex");
    const expected = Buffer.from(match[2], "hex");

    // Băm lại mật khẩu người dùng nhập
    const actual = await scryptAsync(
        password,
        salt,
        64,
        SCRYPT_V1
    );

    // So sánh hai giá trị hash
    return timingSafeEqual(actual, expected);
}