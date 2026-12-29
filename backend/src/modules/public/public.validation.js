import { z } from "zod";

import {
    SERVICE_TYPES,
} from "../../constants/service.constant.js";

import {
    PET_FUR_TYPES,
} from "../../constants/pet.constant.js";

import {
    idParamsSchema,
    pathIdSchema,
} from "../../validations/service-common.validation.js";

import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

// Các điều kiện lọc bảng giá theo đặc điểm thú cưng
const priceFilters = {
    petTypeId: pathIdSchema.optional(),

    furType: z.enum(PET_FUR_TYPES, {
        error: "Loại lông phải là SHORT hoặc LONG",
    }).optional(),

    weight: z
        .string()
        .regex(
            /^\d{1,4}(\.\d{1,2})?$/,
            "Cân nặng phải có tối đa 2 chữ số thập phân"
        )
        .transform(Number)
        .pipe(
            z.number()
                .positive("Cân nặng phải lớn hơn 0")
                .max(
                    9999.99,
                    "Cân nặng vượt quá giới hạn cho phép"
                )
        )
        .optional(),
};

// PU01 - Kiểm tra tham số danh mục công khai
export const categories = z.object({
    query: paginationQuerySchema.strict(),
});

// PU02 - Kiểm tra bộ lọc danh sách dịch vụ
export const services = z.object({
    query: paginationQuerySchema
        .extend({
            search: z
                .string()
                .trim()
                .max(
                    200,
                    "Từ khóa tìm kiếm tối đa 200 ký tự"
                )
                .optional(),

            categoryId: pathIdSchema.optional(),

            serviceType: z.enum(SERVICE_TYPES, {
                error: "Loại dịch vụ phải là SINGLE hoặc COMBO",
            }).optional(),

            ...priceFilters,
        })
        .strict(),
});

// PU03 - Kiểm tra ID dịch vụ công khai
export const detail = z.object({
    params: idParamsSchema,

    query: z.strictObject({}),
});

// PU04 - Kiểm tra bộ lọc bảng giá công khai
export const prices = z.object({
    params: idParamsSchema,

    query: paginationQuerySchema
        .extend(priceFilters)
        .strict(),
});