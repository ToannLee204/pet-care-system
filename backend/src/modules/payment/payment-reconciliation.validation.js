import { z } from "zod";

// Kiểm tra ID làm mốc phân trang danh sách đối soát
const reconciliationAfterIdSchema = z
    .string({
        error: "ID phân trang không hợp lệ.",
    })
    .regex(/^(0|[1-9]\d{0,9})$/, {
        message: "ID phân trang không hợp lệ.",
    })
    .transform(Number)
    .pipe(
        z.number()
            .int()
            .min(0)
            .max(4294967295, {
                message: "ID phân trang vượt quá giới hạn.",
            })
    )
    .default(0);

// PM05 - Kiểm tra dữ liệu truy vấn danh sách
// giao dịch VNPay cần đối soát
export const getVnpayReviewQueueSchema = z.object({
    query: z.strictObject({
        afterId: reconciliationAfterIdSchema,
    }),
});