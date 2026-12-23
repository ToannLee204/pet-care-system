import { createSecretKey } from "node:crypto";

import env from "./environment.js";

// Kiểm tra khóa bí mật JWT
if (!/^[0-9a-f]{64}$/i.test(env.JWT_ACCESS_SECRET ?? "")) {
    throw new Error(
        "JWT_ACCESS_SECRET phải gồm 64 ký tự hex"
    );
}

// Kiểm tra thời gian tồn tại của Access Token
if (
    !Number.isSafeInteger(env.JWT_ACCESS_TTL_SECONDS) ||
    env.JWT_ACCESS_TTL_SECONDS <= 0
) {
    throw new Error(
        "JWT_ACCESS_TTL_SECONDS phải là số nguyên dương"
    );
}

// Cấu hình xác thực
const authConfig = Object.freeze({
    accessTokenKey: createSecretKey(
        Buffer.from(env.JWT_ACCESS_SECRET, "hex")
    ),

    accessTokenExpiresIn: env.JWT_ACCESS_TTL_SECONDS,

    algorithm: "HS256",
});

export default authConfig;