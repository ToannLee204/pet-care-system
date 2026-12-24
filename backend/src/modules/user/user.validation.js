import { z } from "zod";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

// Kiểm tra dữ liệu truy vấn danh sách tài khoản
export const getUsersSchema = z.object({
    query: paginationQuerySchema.extend({
        search: z.string()
            .trim()
            .max(255, "Từ khóa tìm kiếm không được vượt quá 255 ký tự")
            .optional(),

        role: z.enum(Object.values(USER_ROLES), {
            error: "Vai trò không hợp lệ",
        }).optional(),

        status: z.enum(Object.values(USER_STATUSES), {
            error: "Trạng thái tài khoản không hợp lệ",
        }).optional(),
    }),
});

// Kiểm tra ID tài khoản
export const userIdParamsSchema = z.strictObject({
    id: z.string()
        .regex(/^[1-9]\d{0,9}$/, "ID tài khoản không hợp lệ")
        .transform(Number)
        .refine(
            (value) => value <= 4294967295,
            "ID tài khoản vượt quá phạm vi cho phép"
        ),
});

// Kiểm tra dữ liệu lấy chi tiết tài khoản
export const getUserByIdSchema = z.object({
    params: userIdParamsSchema,
});

// Kiểm tra dữ liệu cập nhật trạng thái tài khoản
export const updateUserStatusSchema = z.object({
    params: userIdParamsSchema,

    body: z.strictObject({
        status: z.enum(Object.values(USER_STATUSES), {
            error: "Trạng thái tài khoản không hợp lệ",
        }),
    }),
});

// Kiểm tra dữ liệu cập nhật tài khoản cá nhân
export const updateMeSchema = z.object({
    body: z.strictObject({
        displayName: z.string({
            error: "Tên hiển thị không hợp lệ",
        })
            .trim()
            .min(1, "Tên hiển thị không được để trống")
            .max(100, "Tên hiển thị không được vượt quá 100 ký tự"),
    }),
});