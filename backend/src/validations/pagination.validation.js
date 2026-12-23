import { z } from "zod";

const MAX_LIMIT = 100;

const MAX_PAGE = Math.floor(
    Number.MAX_SAFE_INTEGER / MAX_LIMIT
);

/**
 * Kiểm tra và chuyển đổi số nguyên dương
 */
function positiveInteger(field, max) {
    const message = `${field} phải là số nguyên dương`;

    return z.string({ error: message })
        .regex(/^[1-9][0-9]*$/, message)
        .transform(Number)
        .refine(
            (value) => value <= max,
            `${field} không được vượt quá ${max}`
        );
}

/**
 * Schema kiểm tra query phân trang
 */
export const paginationQuerySchema = z.strictObject({
    page: positiveInteger("page", MAX_PAGE).default(1),
    limit: positiveInteger("limit", MAX_LIMIT).default(10),
});

/**
 * Schema dùng trực tiếp với Validation Middleware
 */
export const paginationSchema = z.object({
    query: paginationQuerySchema,
});