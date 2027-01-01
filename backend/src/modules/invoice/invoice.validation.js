import { z } from "zod";
import {
    INVOICE_STATUSES,
} from "../../constants/invoice.constant.js";
import {
    billingIdParamsSchema,
    createBillingListQuerySchema,
} from "../../validations/billing-common.validation.js";

// Kiểm tra trạng thái hóa đơn theo constant dùng chung
const invoiceStatusSchema = z.enum(
    Object.values(INVOICE_STATUSES),
    {
        error: "Trạng thái hóa đơn không hợp lệ.",
    }
);
// Kiểm tra bộ lọc danh sách hóa đơn
const invoiceListQuerySchema = createBillingListQuerySchema({
    status: invoiceStatusSchema.optional(),
});

// Kiểm tra yêu cầu xem danh sách hóa đơn của ADMIN và STAFF
export const getInvoicesSchema = z.object({
    query: invoiceListQuerySchema,
});

// Kiểm tra yêu cầu xem chi tiết hóa đơn của ADMIN và STAFF
export const getInvoiceByIdSchema = z.object({
    params: billingIdParamsSchema,

    query: z.strictObject({}).optional(),
});

// Kiểm tra yêu cầu xem danh sách hóa đơn cá nhân
export const getMyInvoicesSchema = z.object({
    query: invoiceListQuerySchema,
});

// Kiểm tra yêu cầu xem chi tiết hóa đơn cá nhân
export const getMyInvoiceByIdSchema = z.object({
    params: billingIdParamsSchema,

    query: z.strictObject({}).optional(),
});