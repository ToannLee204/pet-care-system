import { User } from "../models/index.js";

import { verifyAccessToken } from "../utils/jwt.util.js";

import { AppError } from "../errors/app.error.js";

import { HTTP_STATUS } from "../constants/http-status.constant.js";
import { USER_STATUSES } from "../constants/user.constant.js";

import {
    canAccessAccount,
} from "../modules/auth/auth.service.js";

/**
 * Middleware xác thực người dùng
 */
export async function authenticate(req, res, next) {
    // Lấy Authorization Header
    const authorization = req.get("Authorization");

    const match = authorization?.match(/^Bearer +(\S+)$/i);

    if (!match) {
        res.set("WWW-Authenticate", "Bearer");

        throw new AppError(
            "Vui lòng đăng nhập để tiếp tục",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Xác minh Access Token
    const token = match[1];

    let payload;

    try {
        payload = verifyAccessToken(token);
    } catch (error) {
        if (error instanceof AppError &&
            error.statusCode === HTTP_STATUS.UNAUTHORIZED) {
            res.set("WWW-Authenticate", 'Bearer error="invalid_token"');
        }

        throw error;
    }

    // Tìm tài khoản trong Database
    const user = await User.findByPk(payload.userId, {
    attributes: [
        "id",
        "email",
        "displayName",
        "avatar",
        "role",
        "status",
    ],
    });
    // Kiểm tra tài khoản tồn tại
    if (!user) {
        res.set("WWW-Authenticate", 'Bearer error="invalid_token"');

        throw new AppError(
            "Tài khoản không tồn tại",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Kiểm tra trạng thái tài khoản và điều kiện làm việc của nhân viên
    if (!(await canAccessAccount(user))) {
        return next(
            new AppError(
                "Tài khoản không được phép truy cập",
                HTTP_STATUS.FORBIDDEN
            )
        );
    }

    // Lưu thông tin người dùng đã xác thực
    req.user = {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatar: user.avatar,
        role: user.role,
        status: user.status,
    };

    return next();
}