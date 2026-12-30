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