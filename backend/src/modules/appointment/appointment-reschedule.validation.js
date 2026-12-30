import { z } from "zod";

import {
    appointmentDetailSchema,
} from "./appointment-read.validation.js";

// Kiểm tra ngày muốn đổi lịch.
const workDate = z.iso.date("Ngày không hợp lệ")
    .regex(
        /^[1-9]\d{3}-\d{2}-\d{2}$/,
        "Ngày phải có dạng YYYY-MM-DD"
    );

// Kiểm tra giờ bắt đầu theo bước 15 phút.
const time = z.string().regex(
    /^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/,
    "Giờ phải có dạng HH:mm và theo bước 15 phút"
);

// AP12 - Kiểm tra yêu cầu tìm giờ trống để đổi lịch.
export const rescheduleTimesSchema =
    appointmentDetailSchema.extend({
        query: z.strictObject({
            workDate,
        }),
    });

// AP13 - Kiểm tra yêu cầu đổi ngày giờ lịch hẹn.
export const rescheduleSchema =
    appointmentDetailSchema.extend({
        body: z.strictObject({
            workDate,
            time,
        }),
    });