import { z } from "zod";

import {
    paginationQuerySchema,
} from "./pagination.validation.js";

import {
    PAYMENT_METHODS,
} from "../constants/payment.constant.js";

// Kiểm tra ID nguyên dương trong phạm vi INT UNSIGNED
export const billingIdSchema = z
    .string()
    .regex(
        /^[1-9][0-9]{0,9}$/,
        "ID phải là số nguyên dương và không có số 0 ở đầu."
    )
    .transform(Number)
    .pipe(
        z
            .number()
            .int()
            .max(4294967295, "ID vượt quá giới hạn cho phép.")
    );

// Kiểm tra tham số ID trên đường dẫn
export const billingIdParamsSchema = z.strictObject({
    id: billingIdSchema,
});

// Kiểm tra từ khóa tìm kiếm
export const billingKeywordSchema = z
    .string()
    .trim()
    .min(1, "Từ khóa tìm kiếm không được để trống.")
    .max(100, "Từ khóa tìm kiếm không vượt quá 100 ký tự.");

// Kiểm tra phương thức thanh toán khi tra cứu lịch sử
export const paymentMethodFilterSchema = z.enum(
    Object.values(PAYMENT_METHODS),
    {
        error: "Phương thức thanh toán không hợp lệ.",
    }
);

// Kiểm tra ngày theo định dạng YYYY-MM-DD
export const billingDateSchema = z.iso.date({
    error: "Ngày không hợp lệ. Vui lòng sử dụng YYYY-MM-DD.",
});

// Kiểm tra ghi chú thanh toán
export const paymentNoteSchema = z
    .string()
    .trim()
    .min(1, "Ghi chú không được để trống.")
    .max(500, "Ghi chú không vượt quá 500 ký tự.");

// Tạo schema phân trang và bộ lọc dùng chung
export function createBillingListQuerySchema(filters = {}) {
    return paginationQuerySchema
        .extend({
            keyword: billingKeywordSchema.optional(),

            paymentMethod: paymentMethodFilterSchema.optional(),

            fromDate: billingDateSchema.optional(),

            toDate: billingDateSchema.optional(),

            ...filters,
        })
        .strict()
        .refine(
            (query) =>
                !query.fromDate ||
                !query.toDate ||
                query.fromDate <= query.toDate,
            {
                path: ["toDate"],
                message: "Ngày kết thúc không được trước ngày bắt đầu.",
            }
        );
}