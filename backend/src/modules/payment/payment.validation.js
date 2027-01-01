import { z } from "zod";

import {
    billingIdParamsSchema,
    createBillingListQuerySchema,
    paymentNoteSchema,
} from "../../validations/billing-common.validation.js";

// Kiểm tra yêu cầu xác nhận đã thu đủ tiền mặt
export const confirmCashPaymentSchema = z.object({
    params: billingIdParamsSchema,

    query: z.strictObject({}).optional(),

    body: z
        .strictObject({
            note: paymentNoteSchema.optional(),
        })
        .optional(),
});

// Kiểm tra yêu cầu tạo đường dẫn thanh toán VNPay
export const createVnpayPaymentSchema = z.object({
    params: billingIdParamsSchema,

    query: z.strictObject({}).optional(),

    body: z.strictObject({}).optional(),
});

// Kiểm tra yêu cầu xem danh sách khoản thanh toán
export const getPaymentsSchema = z.object({
    query: createBillingListQuerySchema(),
});

// Kiểm tra yêu cầu xem chi tiết khoản thanh toán
export const getPaymentByIdSchema = z.object({
    params: billingIdParamsSchema,

    query: z.strictObject({}).optional(),
});