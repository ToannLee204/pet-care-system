import { z } from "zod";

// Kiểm tra yêu cầu bắt đầu chăm sóc thú cưng.
export const startAppointmentSchema = z.strictObject({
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

    body: z.strictObject({}).optional(),
});