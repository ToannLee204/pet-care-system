import { z } from "zod";

import {
    PET_FUR_TYPES
} from "../../constants/pet.constant.js";

import {
    SERVICE_PRICE_STATUSES,
    SLOT_MINUTES
} from "../../constants/service-price.constant.js";

import {
    idSchema,
    pathIdSchema
} from "../../validations/service-common.validation.js";

// Kiểm tra cận cân nặng theo kiểu DECIMAL(6,2).
// Cận dưới của bảng giá được phép bằng 0.
const weightBoundSchema = z.number()
    .min(
        0,
        "Cân nặng không được âm"
    )
    .max(
        9999.99,
        "Cân nặng vượt giới hạn"
    )
    .refine(
        value => /^\d+(\.\d{1,2})?$/.test(String(value)),
        "Cân nặng có tối đa 2 chữ số thập phân"
    );

// Kiểm tra trạng thái áp dụng của mức giá.
export const servicePriceStatusSchema = z.enum(
    SERVICE_PRICE_STATUSES,
    {
        error: "Trạng thái mức giá không hợp lệ"
    }
);

// Kiểm tra dữ liệu thêm mức giá cho một dịch vụ.
export const createServicePriceSchema = z.object({
    params: z.strictObject({
        serviceId: pathIdSchema
    }),

    body: z.strictObject({
        petTypeId: idSchema,

        furType: z.enum(PET_FUR_TYPES, {
            error: "Loại lông không hợp lệ"
        }),

        minWeight: weightBoundSchema.default(0),

        maxWeight: weightBoundSchema
            .nullable()
            .default(null),

        price: z.number()
            .int("Giá phải là số nguyên")
            .min(0, "Giá không được âm")
            .max(
                999999999999,
                "Giá vượt giới hạn cho phép"
            ),

        duration: z.number()
            .int("Thời lượng phải là số nguyên")
            .min(
                1,
                "Thời lượng phải lớn hơn 0"
            )
            .max(
                65535,
                "Thời lượng vượt giới hạn cho phép"
            )
            .multipleOf(
                SLOT_MINUTES,
                "Thời lượng phải chia hết cho 15 phút"
            )
    })
        .refine(
            body =>
                body.maxWeight === null ||
                body.maxWeight > body.minWeight,
            {
                path: ["maxWeight"],
                message: "Cận trên phải lớn hơn cận dưới"
            }
        )
});