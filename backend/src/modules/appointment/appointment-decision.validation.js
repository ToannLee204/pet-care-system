import { z } from "zod";

import {
    appointmentDetailSchema,
} from "./appointment-read.validation.js";

// Kiểm tra yêu cầu xác nhận lịch hẹn.
// Không cho phép client tự truyền trạng thái hoặc thời điểm xác nhận.
export const confirmAppointmentSchema =
    appointmentDetailSchema.extend({
        body: z.strictObject({}).optional(),
    });

// Kiểm tra yêu cầu từ chối lịch hẹn.
export const rejectAppointmentSchema =
    appointmentDetailSchema.extend({
        body: z.strictObject({
            reason: z.string()
                .trim()
                .min(
                    1,
                    "Vui lòng nhập lý do từ chối"
                )
                .refine(
                    (value) =>
                        Buffer.byteLength(value, "utf8") <= 65535,
                    "Lý do từ chối vượt quá 65.535 byte"
                ),
        }),
    });

// Kiểm tra dữ liệu yêu cầu hủy lịch hẹn.
// Service sẽ kiểm tra trường hợp bắt buộc nhập lý do.
export const cancelAppointmentSchema =
    appointmentDetailSchema.extend({
        body: z.strictObject({
            reason: z.string()
                .trim()
                .min(
                    1,
                    "Lý do hủy không được để trống"
                )
                .refine(
                    (value) =>
                        Buffer.byteLength(value, "utf8") <= 65535,
                    "Lý do hủy vượt quá 65.535 byte"
                )
                .optional(),
        }).optional(),
    });

// AP16 - Kiểm tra dữ liệu đánh dấu khách không đến.
export const noShowAppointmentSchema =
    appointmentDetailSchema.extend({
        body: z.strictObject({
            note: z.string()
                .trim()
                .min(
                    1,
                    "Ghi chú không được để trống"
                )
                .refine(
                    (value) =>
                        Buffer.byteLength(
                            value,
                            "utf8"
                        ) <= 65535,

                    "Ghi chú vượt quá 65.535 byte"
                )
                .optional(),
        }).optional(),
    });

// Kiểm tra dữ liệu xác nhận khách hàng đã đến.
export const arrivalAppointmentSchema = z.strictObject({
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