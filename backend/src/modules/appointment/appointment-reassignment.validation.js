import { z } from "zod";

import {
    appointmentDetailSchema,
} from "./appointment-read.validation.js";

// Kiểm tra ID dạng số nguyên dương của MySQL INT UNSIGNED.
const id = z.number()
    .int()
    .positive()
    .max(4294967295);

// AP14 - Kiểm tra yêu cầu xem nhân viên có thể nhận thay.
export const reassignmentOptionsSchema =
    appointmentDetailSchema;

// AP15 - Kiểm tra yêu cầu điều chuyển nhân viên.
export const reassignSchema =
    appointmentDetailSchema.extend({
        body: z.strictObject({
            employeeId: id,

            expectedHistoryId: id,

            reason: z.string()
                .trim()
                .min(1)
                .max(1000)
                .optional(),

            approval: z.strictObject({
                approved: z.literal(true),

                channel: z.enum([
                    "PHONE",
                    "IN_PERSON",
                ]),
            }).optional(),
        }),
    });