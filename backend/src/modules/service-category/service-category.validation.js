import { z } from "zod";
import {
    paginationQuerySchema
} from "../../validations/pagination.validation.js";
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

// Kiểm tra phân trang và bộ lọc danh mục dịch vụ.
export const getServiceCategoriesSchema = z.object({
    query: paginationQuerySchema.extend({
        search: z.string()
            .trim()
            .max(
                150,
                "Từ khóa tìm kiếm tối đa 150 ký tự"
            )
            .optional(),

        status: z.enum(SERVICE_CATEGORY_STATUSES, {
            error: "Trạng thái danh mục không hợp lệ"
        })
            .optional()
    }).strict()
});

// Kiểm tra ID và từ chối bộ lọc khi xem chi tiết danh mục.
export const getServiceCategoryByIdSchema = z.object({
    params: idParamsSchema,

    query: z.strictObject({})
});

// Kiểm tra ID, query và body khi xóa ảnh hoặc xóa mềm danh mục.
export const deleteServiceCategorySchema = z.object({
    params: idParamsSchema,

    query: z.strictObject({}),

    body: z.strictObject({})
        .optional()
});