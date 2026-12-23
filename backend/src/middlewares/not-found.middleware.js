import { HTTP_STATUS } from "../constants/http-status.constant.js";
import { AppError } from "../errors/app.error.js";

/**
 * Middleware xử lý API không tồn tại
 */
export function notFoundHandler(req, res, next) {
    return next(
        new AppError(
            "API không tồn tại",
            HTTP_STATUS.NOT_FOUND
        )
    );
}