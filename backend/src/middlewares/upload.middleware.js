import multer from "multer";

import { AppError } from "../errors/app.error.js";
import { HTTP_STATUS } from "../constants/http-status.constant.js";

// Dung lượng tối đa 5 MiB
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Các định dạng ảnh được phép
const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

// Cấu hình Multer
const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: MAX_FILE_SIZE + 1,
        files: 1,
        fields: 0,
        parts: 2,
    },

    fileFilter: (req, file, callback) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            return callback(
                new AppError(
                    "Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP",
                    HTTP_STATUS.UNPROCESSABLE_ENTITY
                )
            );
        }

        callback(null, true);
    },
});

// Middleware tiếp nhận một hình ảnh
export function uploadSingleImage(fieldName) {
    return (req, res, next) => {
        upload.single(fieldName)(req, res, (error) => {
            if (error instanceof multer.MulterError) {
                if (error.code === "LIMIT_FILE_SIZE") {
                    return next(
                        new AppError(
                            "Dung lượng ảnh không được vượt quá 5 MiB",
                            HTTP_STATUS.PAYLOAD_TOO_LARGE
                        )
                    );
                }

                return next(
                    new AppError(
                        "Dữ liệu upload không hợp lệ hoặc vượt quá số lượng file",
                        HTTP_STATUS.UNPROCESSABLE_ENTITY
                    )
                );
            }

            if (error) {
                return next(error);
            }

            if (!req.file) {
                return next(
                    new AppError(
                        "Vui lòng chọn hình ảnh",
                        HTTP_STATUS.UNPROCESSABLE_ENTITY
                    )
                );
            }

            if (req.file.size > MAX_FILE_SIZE) {
                return next(
                    new AppError(
                        "Dung lượng ảnh không được vượt quá 5 MiB",
                        HTTP_STATUS.PAYLOAD_TOO_LARGE
                    )
                );
            }

            next();
        });
    };
}