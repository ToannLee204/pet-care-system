import { z } from "zod";

// Kiểm tra dữ liệu tiếp nhận thú cưng.
export const checkInAppointmentSchema = z.strictObject({
    params: z.strictObject({
        id: z.string()
            .regex(/^[1-9]\d{0,9}$/, {
                message: "Mã lịch hẹn không hợp lệ.",
            })
            .transform(Number)
            .pipe(
                z.number()
                    .int()
                    .positive()
                    .max(4294967295)
            ),
    }),

    query: z.strictObject({}),

    body: z.strictObject({
        // Cân nặng thực tế của thú cưng.
        weight: z.number({
            error: "Cân nặng phải là số.",
        })
            .min(0.01, {
                message: "Cân nặng tối thiểu là 0.01 kg.",
            })
            .max(9999.99, {
                message: "Cân nặng vượt quá giới hạn.",
            })
            .multipleOf(0.01, {
                message: "Cân nặng chỉ được có tối đa 2 chữ số thập phân.",
            }),

        // Loại lông thực tế của thú cưng.
        furType: z.enum(["SHORT", "LONG"], {
            error: "Loại lông phải là SHORT hoặc LONG.",
        }),
    }),
});