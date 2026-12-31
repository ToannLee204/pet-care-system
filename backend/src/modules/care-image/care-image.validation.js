import { z } from "zod";

import {
    CARE_IMAGE_TYPES,
} from "../../constants/care.constant.js";

// Kiểm tra mã định danh trên đường dẫn.
const idSchema = z.string()
    .regex(/^[1-9]\d{0,9}$/, {
        message: "Mã định danh không hợp lệ.",
    })
    .transform(Number)
    .pipe(
        z.number()
            .int()
            .positive()
            .max(4294967295)
    );

// CI01 - Kiểm tra thông tin tải ảnh chăm sóc.
export const createCareImageSchema = z.strictObject({
    params: z.strictObject({
        id: idSchema,
        recordId: idSchema,
    }),

    query: z.strictObject({
        imageType: z.enum(
            Object.values(CARE_IMAGE_TYPES),
            {
                error: "Loại ảnh phải là BEFORE, DURING hoặc AFTER.",
            }
        ),
    }),

    body: z.strictObject({}).optional(),
});

// CI02 - Kiểm tra yêu cầu xem ảnh chăm sóc.
export const getCareImageSchema = z.strictObject({
    params: z.strictObject({
        id: idSchema,
        recordId: idSchema,
        imageId: idSchema,
    }),

    query: z.strictObject({}),

    body: z.strictObject({}).optional(),
});