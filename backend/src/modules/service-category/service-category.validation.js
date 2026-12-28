import { z } from "zod";

import {
    SERVICE_CATEGORY_STATUSES
} from "../../constants/service-category.constant.js";

import {
    idParamsSchema,
    nameSchema
} from "../../validations/service-common.validation.js";

// Khai báo các trường được phép nhập khi tạo danh mục.
const categoryBodySchema = z.strictObject({
    name: nameSchema(150),

    description: z.string()
        .trim()
        .nullable()
        .optional()
});

// Kiểm tra dữ liệu tạo danh mục dịch vụ.
export const createServiceCategorySchema = z.object({
    body: categoryBodySchema
});

// Kiểm tra dữ liệu cập nhật danh mục dịch vụ.
export const updateServiceCategorySchema = z.object({
    params: idParamsSchema,

    body: categoryBodySchema
        .partial()
        .refine(
            body => Object.keys(body).length > 0,
            "Cần nhập ít nhất một trường để cập nhật"
        )
});

// Kiểm tra yêu cầu thay đổi trạng thái danh mục.
export const changeServiceCategoryStatusSchema = z.object({
    params: idParamsSchema,

    body: z.strictObject({
        status: z.enum(SERVICE_CATEGORY_STATUSES, {
            error: "Trạng thái danh mục không hợp lệ"
        })
    })
});