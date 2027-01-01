import { z } from "zod";

// Kiểm tra ID lịch hẹn cần bàn giao
const appointmentIdSchema = z
    .string({
        error: "ID lịch hẹn không hợp lệ.",
    })
    .regex(/^[1-9]\d{0,9}$/, {
        message: "ID lịch hẹn không hợp lệ.",
    })
    .transform(Number)
    .pipe(
        z.number()
            .int()
            .min(1)
            .max(4294967295, {
                message: "ID lịch hẹn vượt quá giới hạn.",
            })
    );

// AP26 - Xác nhận đã bàn giao thú cưng cho khách hàng
export const completeAppointmentSchema = z.object({
    params: z.strictObject({
        id: appointmentIdSchema,
    }),

    // Không cho phép truyền tham số truy vấn
    query: z.strictObject({}).optional(),

    // Mọi thông tin bàn giao được xác định từ hệ thống
    body: z.strictObject({}).optional(),
});