import { HTTP_STATUS } from "../constants/http-status.constant.js";
import { AppError } from "../errors/app.error.js";

/**
 * Middleware kiểm tra dữ liệu đầu vào
 */
export function validate(schema) {
    return async (req, res, next) => {
        const result = await schema.safeParseAsync(
            {
                body: req.body,
                params: req.params,
                query: req.query,
            },
            {
                error: (issue) => issue.code === "unrecognized_keys"
                    ? "Có trường không được phép gửi"
                    : "Giá trị không hợp lệ",
            }
        );

        // Xử lý dữ liệu không hợp lệ
        if (!result.success) {
            const errors = result.error.issues.map((issue) => ({
                field: issue.path.join(".") || "request",
                message: issue.message,
            }));

            return next(
                new AppError(
                    "Dữ liệu không hợp lệ",
                    HTTP_STATUS.UNPROCESSABLE_ENTITY,
                    errors
                )
            );
        }

        // Lưu dữ liệu đã kiểm tra và chuẩn hóa
        req.validated = result.data;

        return next();
    };
}