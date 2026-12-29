import { z } from "zod";

import { PET_FUR_TYPES } from "../../constants/pet.constant.js";

import {
    SERVICE_PRICE_STATUSES,
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    idSchema,
    pathIdSchema,
    idParamsSchema,
} from "../../validations/service-common.validation.js";

import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

// Kiểm tra ID dịch vụ trên URL
const serviceParams = z.strictObject({
    serviceId: pathIdSchema,
});

// Kiểm tra loại lông
const fur = z.enum(PET_FUR_TYPES, {
    error: "Loại lông phải là SHORT hoặc LONG",
});

// Kiểm tra trạng thái mức giá
export const servicePriceStatusSchema = z.enum(
    SERVICE_PRICE_STATUSES,
    {
        error: "Trạng thái phải là ACTIVE hoặc INACTIVE",
    }
);

// Kiểm tra giới hạn cân nặng theo DECIMAL(6,2)
const weight = z
    .number()
    .min(0, "Cân nặng không được âm")
    .max(9999.99, "Cân nặng không được vượt quá 9999.99 kg")
    .refine(
        (value) => /^\d+(\.\d{1,2})?$/.test(String(value)),
        "Cân nặng có tối đa 2 chữ số thập phân"
    );

// Các trường được phép thiết lập trong bảng giá
const fields = z.strictObject({
    petTypeId: idSchema,

    furType: fur,

    minWeight: weight,

    maxWeight: weight.nullable(),

    price: z
        .number()
        .int("Giá tiền phải là số nguyên")
        .min(0, "Giá tiền không được âm")
        .max(
            999999999999,
            "Giá tiền vượt quá giới hạn cho phép"
        ),

    duration: z
        .number()
        .int("Thời lượng phải là số nguyên")
        .positive("Thời lượng phải lớn hơn 0")
        .max(65535, "Thời lượng vượt quá giới hạn cho phép")
        .multipleOf(
            SLOT_MINUTES,
            `Thời lượng phải chia hết cho ${SLOT_MINUTES} phút`
        ),
});

// SP01 - Kiểm tra dữ liệu tạo mức giá
export const createServicePriceSchema = z.object({
    params: serviceParams,

    body: fields
        .extend({
            minWeight: weight.default(0),

            maxWeight: weight.nullable().default(null),
        })
        .refine(
            (body) =>
                body.maxWeight === null ||
                body.maxWeight > body.minWeight,
            {
                path: ["maxWeight"],
                message: "Cân nặng tối đa phải lớn hơn cân nặng tối thiểu",
            }
        ),
});

// SP02 - Kiểm tra bộ lọc danh sách bảng giá
export const listPricesSchema = z.object({
    params: serviceParams,

    query: paginationQuerySchema
        .extend({
            petTypeId: pathIdSchema.optional(),

            furType: fur.optional(),

            status: servicePriceStatusSchema.optional(),
        })
        .strict(),
});

// SP03 - Kiểm tra ID mức giá
export const getPriceSchema = z.object({
    params: idParamsSchema,
});

// SP04 - Kiểm tra dữ liệu cập nhật mức giá
export const updatePriceSchema = z.object({
    params: idParamsSchema,

    body: fields
        .partial()
        .refine(
            (body) => Object.keys(body).length > 0,
            "Cần ít nhất một trường để cập nhật"
        ),
});

// SP05 - Kiểm tra dữ liệu thay đổi trạng thái
export const updatePriceStatusSchema = z.object({
    params: idParamsSchema,

    body: z.strictObject({
        status: servicePriceStatusSchema,
    }),
});