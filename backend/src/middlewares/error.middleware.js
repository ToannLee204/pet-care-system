import Sequelize from "sequelize";

import { HTTP_STATUS } from "../constants/http-status.constant.js";
import { AppError } from "../errors/app.error.js";
import { sendError } from "../utils/api-response.util.js";

/**
 * Middleware xử lý lỗi chung cho toàn bộ hệ thống
 */
export function errorHandler(err, req, res, next) {
    // Kiểm tra response đã gửi header hay chưa
    if (res.headersSent) {
        return next(err);
    }

    // Xử lý lỗi nghiệp vụ
    if (err instanceof AppError && err.statusCode < 500) {
        return sendError(res, {
            statusCode: err.statusCode,
            message: err.message,
            errors: err.errors,
        });
    }

    // Xử lý lỗi trùng khóa duy nhất
    if (err instanceof Sequelize.UniqueConstraintError) {
        return sendError(res, {
            statusCode: HTTP_STATUS.CONFLICT,
            message: "Dữ liệu bị trùng với bản ghi đã tồn tại",
        });
    }

    // Xử lý lỗi khóa ngoại
    if (err instanceof Sequelize.ForeignKeyConstraintError) {
        return sendError(res, {
            statusCode: HTTP_STATUS.CONFLICT,
            message: "Thao tác xung đột với dữ liệu liên quan",
        });
    }

    // Xử lý lỗi validation của Sequelize
    if (err instanceof Sequelize.ValidationError) {
        return sendError(res, {
            statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
            message: "Dữ liệu không hợp lệ",
        });
    }

    // Xử lý lỗi HTTP do Express cung cấp
    if (
        Number.isInteger(err?.status) &&
        err.status >= 400 &&
        err.status < 500
    ) {
        let message = "Yêu cầu không hợp lệ";

        if (err.type === "entity.parse.failed") {
            message = "Nội dung yêu cầu sai định dạng";
        } else if (err.type === "entity.too.large") {
            message = "Dữ liệu gửi lên vượt quá dung lượng cho phép";
        }

        return sendError(res, {
            statusCode: err.status,
            message,
        });
    }

    // Ghi nhận lỗi hệ thống
    console.error("Lỗi máy chủ", {
        method: req.method,
        route: req.route?.path,
        name: err?.name,
    });

    // Phản hồi lỗi hệ thống
    return sendError(res);
}