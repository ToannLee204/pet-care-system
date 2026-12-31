import { z } from "zod";

import {
    checkInAppointmentSchema,
} from "./appointment-check-in.validation.js";

// AP19 - Kiểm tra dữ liệu báo giá lại.
export const reEstimateAppointmentSchema =
    checkInAppointmentSchema;

// AP20 - Kiểm tra dữ liệu xác nhận điều chỉnh và tiếp nhận.
export const confirmAdjustedCheckInSchema =
    checkInAppointmentSchema.extend({
        body: checkInAppointmentSchema.shape.body.extend({
            // Phiên bản báo giá nhận được từ AP19.
            quoteVersion: z.string()
                .regex(/^[a-f0-9]{64}$/, {
                    message: "Phiên bản báo giá không hợp lệ.",
                }),

            // Nhân viên ghi nhận sự đồng ý của khách hàng.
            customerApproved: z.boolean({
                error: "Xác nhận của khách hàng phải là boolean.",
            }),
        }),
    });