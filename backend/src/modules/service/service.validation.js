import { z } from "zod";

import {
    SERVICE_TYPES,
    SERVICE_STATUSES
} from "../../constants/service.constant.js";

import {
    idSchema,
    pathIdSchema,
    idParamsSchema,
    nameSchema
} from "../../validations/service-common.validation.js";

import {
    paginationQuerySchema
} from "../../validations/pagination.validation.js";

// Khai báo các trường dùng chung của dịch vụ đơn và combo.
export const serviceFields = {
    categoryId: idSchema,

    name: nameSchema(200),

    serviceType: z.enum(SERVICE_TYPES, {
        error: "Loại dịch vụ không hợp lệ"
    }),

    description: z.string()
        .trim()
        .nullable()
        .optional()
};

// Kiểm tra trạng thái dùng cho bộ lọc và thao tác đổi trạng thái.
export const serviceStatusSchema = z.enum(
    SERVICE_STATUSES,
    {
        error: "Trạng thái dịch vụ không hợp lệ"
    }
);

// Kiểm tra dữ liệu tạo dịch vụ đơn.
export const createServiceSchema = z.object({
    body: z.strictObject({
        ...serviceFields,

        // Chỉ cho phép tạo dịch vụ đơn ở bước hiện tại.
        serviceType: z.literal(SERVICE_TYPES.SINGLE, {
            error: "Loại dịch vụ phải là SINGLE"
        }),

        // Kiểm tra giới hạn lưu trữ của cột TEXT trong MySQL.
        description: serviceFields.description.refine(
            value =>
                value == null ||
                Buffer.byteLength(value, "utf8") <= 65535,
            "Mô tả vượt giới hạn 65.535 byte của cột TEXT"
        )
    })
});

// Kiểm tra phân trang và các bộ lọc của danh sách dịch vụ.
export const getServicesSchema = z.object({
    query: paginationQuerySchema.extend({
        search: z.string()
            .trim()
            .max(
                200,
                "Từ khóa tối đa 200 ký tự"
            )
            .optional(),

        categoryId: pathIdSchema.optional(),

        serviceType: serviceFields.serviceType.optional(),

        status: serviceStatusSchema.optional(),

        petTypeId: pathIdSchema.optional()
    }).strict()
});

// Kiểm tra ID khi xem chi tiết dịch vụ.
export const getServiceByIdSchema = z.object({
    params: idParamsSchema,

    query: z.strictObject({})
});