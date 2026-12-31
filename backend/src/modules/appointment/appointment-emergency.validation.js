import { z } from "zod";

// Kiểm tra mã nhân viên.
const employeeIdSchema = z.number()
    .int()
    .positive()
    .max(4294967295);

// Kiểm tra yêu cầu bàn giao lịch khẩn cấp.
export const emergencyReassignSchema = z.strictObject({
    params: z.strictObject({
        id: z.string()
            .regex(/^[1-9]\d{0,9}$/)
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
        // Nhân viên đang phụ trách trước khi bàn giao.
        currentEmployeeId: employeeIdSchema,

        // Nhân viên tiếp nhận công việc.
        employeeId: employeeIdSchema,

        // Lý do bàn giao bắt buộc.
        reason: z.string()
            .trim()
            .min(1, {
                message: "Vui lòng nhập lý do bàn giao.",
            })
            .max(1000),

        // Xác nhận của khách nếu có chỉ định nhân viên.
        approval: z.strictObject({
            approved: z.literal(true),

            channel: z.enum([
                "PHONE",
                "IN_PERSON",
            ]),
        }).optional(),
    }).refine(
        body => body.currentEmployeeId !== body.employeeId,
        {
            message: "Nhân viên nhận bàn giao phải khác nhân viên cũ.",
        }
    ),
});