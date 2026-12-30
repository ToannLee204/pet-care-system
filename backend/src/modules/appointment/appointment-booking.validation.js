import { z } from "zod";

import {
    availableTimesSchema,
} from "./appointment-availability.validation.js";


// Tái sử dụng dữ liệu tìm giờ trống và bổ sung thông tin đặt lịch.
export const bookingBodySchema =
    availableTimesSchema.shape.body.extend({

        // Giờ bắt đầu phải nằm ở đầu một khung 15 phút.
        time: z.string().regex(
            /^([01]\d|2[0-3]):(00|15|30|45)$/,
            "Giờ hẹn phải có dạng HH:mm và đúng khung 15 phút."
        ),

        // Ghi chú của khách hàng cho lần chăm sóc.
        customerNote: z.string()
            .trim()
            .refine(
                (value) =>
                    Buffer.byteLength(value, "utf8") <= 65535,
                "Ghi chú vượt quá dung lượng cho phép."
            )
            .nullish(),
    });

// AP02 - Kiểm tra dữ liệu yêu cầu đặt lịch online.
export const createOnlineAppointmentSchema = z.object({
    // Không cho phép truyền thêm tham số truy vấn.
    query: z.strictObject({}),

    // Tái sử dụng quy tắc kiểm tra dữ liệu đặt lịch.
    body: bookingBodySchema,
});

