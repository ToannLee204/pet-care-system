import { AppError } from "../errors/app.error.js";

import { HTTP_STATUS } from "../constants/http-status.constant.js";
import { USER_ROLES } from "../constants/user.constant.js";

// Danh sách vai trò hợp lệ
const validRoles = new Set(Object.values(USER_ROLES));

/**
 * Middleware phân quyền người dùng
 */
export function authorize(...allowedRoles) {
    // Kiểm tra cấu hình vai trò
    if (
        allowedRoles.length === 0 ||
        allowedRoles.some((role) => !validRoles.has(role))
    ) {
        throw new TypeError(
            "Danh sách vai trò được phép không hợp lệ"
        );
    }

    return (req, res, next) => {
        // Kiểm tra người dùng đã xác thực
        if (!req.user) {
            res.set("WWW-Authenticate", "Bearer");

            throw new AppError(
                "Vui lòng đăng nhập để tiếp tục",
                HTTP_STATUS.UNAUTHORIZED
            );
        }

        // Kiểm tra quyền truy cập
        if (!allowedRoles.includes(req.user.role)) {
            throw new AppError(
                "Bạn không có quyền thực hiện chức năng này",
                HTTP_STATUS.FORBIDDEN
            );
        }

        return next();
    };
}