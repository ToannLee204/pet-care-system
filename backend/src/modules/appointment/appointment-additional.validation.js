import { z } from "zod";

// Kiểm tra ID dịch vụ phát sinh.
const serviceIdSchema = z.number({
    error: "Mã dịch vụ phải là số.",
})
    .int()
    .positive()
    .max(4294967295);

// Kiểm tra danh sách dịch vụ phát sinh.
const serviceIdsSchema = z.array(serviceIdSchema)
    .min(1, {
        message: "Phải chọn ít nhất một dịch vụ phát sinh.",
    })
    .refine(
        ids => new Set(ids).size === ids.length,
        {
            message: "Danh sách dịch vụ không được trùng nhau.",
        }
    );

// Kiểm tra yêu cầu báo giá dịch vụ phát sinh.
export const additionalEstimateSchema = z.strictObject({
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
        serviceIds: serviceIdsSchema,
    }),
});

// Kiểm tra yêu cầu xác nhận bổ sung dịch vụ phát sinh.
export const confirmAdditionalServicesSchema =
    additionalEstimateSchema.extend({
        body: additionalEstimateSchema.shape.body.extend({
            // Phiên bản báo giá nhận được từ AP22.
            quoteVersion: z.string()
                .regex(/^[a-f0-9]{64}$/, {
                    message: "Phiên bản báo giá không hợp lệ.",
                }),

            // Khách hàng bắt buộc phải đồng ý bổ sung dịch vụ.
            customerApproved: z.literal(true, {
                error: "Cần khách hàng đồng ý bổ sung dịch vụ.",
            }),
        }),
    });