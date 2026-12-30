import { z } from "zod";

import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

import {
    APPOINTMENT_STATUSES,
    BOOKING_SOURCES,
} from "../../constants/appointment.constant.js";

// Kiểm tra ID trên đường dẫn và query.
const idSchema = z.string()
    .regex(
        /^[1-9]\d{0,9}$/,
        "ID phải là số nguyên dương"
    )
    .transform(Number)
    .pipe(
        z.number()
            .int()
            .max(4294967295, "ID vượt giới hạn")
    );

// Kiểm tra ngày hợp lệ theo định dạng YYYY-MM-DD.
const dateSchema = z.iso.date("Ngày không hợp lệ")
    .regex(
        /^[1-9]\d{3}-\d{2}-\d{2}$/,
        "Ngày phải có dạng YYYY-MM-DD"
    );

// Xây dựng bộ lọc danh sách lịch hẹn theo phạm vi quyền.
function listSchema(admin) {
    const query = z.strictObject({
        ...paginationQuerySchema.shape,

        search: z.string()
            .trim()
            .min(1, "Từ khóa không được để trống")
            .max(100, "Từ khóa không vượt quá 100 ký tự")
            .optional(),

        status: z.enum(
            Object.values(APPOINTMENT_STATUSES)
        ).optional(),

        bookingSource: z.enum(
            Object.values(BOOKING_SOURCES)
        ).optional(),

        petId: idSchema.optional(),

        fromDate: dateSchema.optional(),

        toDate: dateSchema.optional(),

        // Chỉ ADMIN được lọc theo khách hàng và nhân viên.
        ...(admin ? {
            customerId: idSchema.optional(),
            employeeId: idSchema.optional(),
        } : {}),
    }).refine(
        (query) =>
            !query.fromDate ||
            !query.toDate ||
            query.fromDate <= query.toDate,
        {
            path: ["toDate"],
            message: "Ngày kết thúc phải từ ngày bắt đầu trở đi",
        }
    );

    return z.object({ query });
}

// Validation danh sách lịch của CUSTOMER và STAFF.
export const personalAppointmentsSchema = listSchema(false);

// Validation danh sách lịch của ADMIN.
export const adminAppointmentsSchema = listSchema(true);

// Validation xem chi tiết lịch hẹn.
export const appointmentDetailSchema = z.object({
    params: z.strictObject({
        id: idSchema,
    }),

    query: z.strictObject({}),
});