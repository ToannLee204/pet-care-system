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

// Kiểm tra dữ liệu khách hàng muốn được phục vụ ngay tại quầy.
const immediateBodySchema = z.strictObject({
    // Bắt buộc phải xác nhận yêu cầu phục vụ ngay.
    immediate: z.literal(true),

    // Tái sử dụng quy tắc kiểm tra thú cưng.
    petId: bookingBodySchema.shape.petId,

    // Tái sử dụng quy tắc kiểm tra dịch vụ.
    serviceIds: bookingBodySchema.shape.serviceIds,

    // Cho phép khách chỉ định nhân viên.
    requestedEmployeeId:
        bookingBodySchema.shape.requestedEmployeeId,

    // Ghi chú của khách hàng.
    customerNote:
        bookingBodySchema.shape.customerNote,
});


// Tại quầy có thể đặt trước hoặc yêu cầu phục vụ ngay.
export const walkInBodySchema = z.union([
    bookingBodySchema,

    immediateBodySchema,
]);


// AP03 - Kiểm tra yêu cầu đặt lịch tại quầy.
export const createWalkInSchema = z.object({
    query: z.strictObject({}),

    body: walkInBodySchema,
});


// AP04 - Kiểm tra yêu cầu đặt lịch qua điện thoại.
export const createPhoneSchema = z.object({
    query: z.strictObject({}),

    body: bookingBodySchema,
});

