import { z } from "zod";

import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

// Kiểm tra ID trên đường dẫn.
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

// Kiểm tra nội dung nhật ký chăm sóc.
const contentSchema = z.string({
    error: "Nội dung nhật ký phải là chuỗi.",
})
    .trim()
    .min(1, {
        message: "Nội dung nhật ký không được để trống.",
    })
    .refine(
        value => Buffer.byteLength(value, "utf8") <= 65535,
        {
            message: "Nội dung nhật ký vượt quá giới hạn cho phép.",
        }
    );

// Kiểm tra trạng thái chia sẻ nhật ký.
const isPublicSchema = z.boolean({
    error: "Trạng thái chia sẻ phải là boolean.",
});

// CR01 - Kiểm tra dữ liệu tạo nhật ký.
export const createCareRecordSchema = z.strictObject({
    params: z.strictObject({
        id: idSchema,
    }),

    query: z.strictObject({}),

    body: z.strictObject({
        content: contentSchema,

        isPublic: isPublicSchema
            .optional()
            .default(false),
    }),
});

// CR02 - Kiểm tra dữ liệu chỉnh sửa nhật ký.
export const updateCareRecordSchema = z.strictObject({
    params: z.strictObject({
        id: idSchema,
        recordId: idSchema,
    }),

    query: z.strictObject({}),

    body: z.strictObject({
        content: contentSchema.optional(),

        isPublic: isPublicSchema.optional(),

        // Phiên bản hiện tại để tránh ghi đè chỉnh sửa mới hơn.
        expectedRevision: z.number()
            .int()
            .nonnegative(),
    }).refine(
        body =>
            body.content !== undefined ||
            body.isPublic !== undefined,
        {
            message: "Cần cung cấp ít nhất một thông tin cần sửa.",
        }
    ),
});

// CR03 - Kiểm tra yêu cầu xem nhật ký theo lịch hẹn.
export const getAppointmentCareRecordsSchema = z.strictObject({
    params: z.strictObject({
        id: idSchema,
    }),

    query: paginationQuerySchema,

    body: z.strictObject({}).optional(),
});

// CR04 - Kiểm tra yêu cầu xem lịch sử chăm sóc theo thú cưng.
export const getPetCareHistorySchema = z.strictObject({
    params: z.strictObject({
        id: idSchema,
    }),

    query: paginationQuerySchema,

    body: z.strictObject({}).optional(),
});