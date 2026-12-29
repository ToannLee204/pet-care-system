import { z } from "zod";

import {
    idSchema,
} from "../../validations/service-common.validation.js";

// Kiểm tra dữ liệu yêu cầu tính giá dịch vụ
export const estimateSchema = z.object({
    // Không nhận tham số truy vấn
    query: z.strictObject({}),

    // Chỉ cho phép gửi ID thú cưng và danh sách dịch vụ
    body: z.strictObject({
        petId: idSchema,

        serviceIds: z
            .array(idSchema)
            .min(
                1,
                "Cần chọn ít nhất một dịch vụ"
            )
            .refine(
                (ids) =>
                    new Set(ids).size === ids.length,

                "ID dịch vụ bị lặp"
            ),
    }),
});