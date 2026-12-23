import jwt from "jsonwebtoken";

import authConfig from "../config/auth.js";
import { HTTP_STATUS } from "../constants/http-status.constant.js";
import { AppError } from "../errors/app.error.js";

/**
 * Tạo Access Token
 */
export function generateAccessToken(userId) {
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new TypeError("ID tài khoản không hợp lệ");
    }

    return jwt.sign(
        {
            userId,
            type: "access",
        },
        authConfig.accessTokenKey,
        {
            algorithm: authConfig.algorithm,
            expiresIn: authConfig.accessTokenExpiresIn,
        }
    );
}

/**
 * Xác minh Access Token
 */
export function verifyAccessToken(token) {
    try {
        const payload = jwt.verify(
            token,
            authConfig.accessTokenKey,
            {
                algorithms: [authConfig.algorithm],
            }
        );

        if (
            !payload ||
            typeof payload !== "object" ||
            payload.type !== "access" ||
            !Number.isSafeInteger(payload.userId) ||
            payload.userId <= 0 ||
            !Number.isSafeInteger(payload.exp)
        ) {
            throw new AppError(
                "Access Token không hợp lệ",
                HTTP_STATUS.UNAUTHORIZED
            );
        }

        return payload;
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new AppError(
                "Access Token đã hết hạn",
                HTTP_STATUS.UNAUTHORIZED
            );
        }

        if (error instanceof jwt.JsonWebTokenError) {
            throw new AppError(
                "Access Token không hợp lệ",
                HTTP_STATUS.UNAUTHORIZED
            );
        }

        throw error;
    }
}