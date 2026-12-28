import { z } from "zod";

import {
    idSchema,
    idParamsSchema
} from "../../validations/service-common.validation.js";

// Kiểm tra số lượng và ID trùng trong danh sách thành phần combo.
export const componentIdsSchema = z.array(idSchema)
    .min(
        2,
        "Combo phải có ít nhất 2 dịch vụ đơn"
    )
    .refine(
        ids => new Set(ids).size === ids.length,
        "Dịch vụ thành phần bị trùng"
    );

// Kiểm tra yêu cầu thay thế toàn bộ thành phần combo.
export const replaceComboComponentsSchema = z.object({
    params: idParamsSchema,

    body: z.strictObject({
        serviceIds: componentIdsSchema
    })
});