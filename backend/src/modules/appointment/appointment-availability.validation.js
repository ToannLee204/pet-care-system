import { z } from "zod";

import {
    estimateSchema,
} from "../service/service-estimate.validation.js";


// Tái sử dụng quy tắc kiểm tra thú cưng và dịch vụ của ES01.
const selection = estimateSchema.shape.body.shape;


// Kiểm tra ngày thực tế và giới hạn năm của kiểu DATE trong MySQL.
const workDateSchema = z.iso.date({
    error: "Ngày hẹn phải là ngày hợp lệ theo định dạng YYYY-MM-DD.",
}).regex(
    /^[1-9]\d{3}-\d{2}-\d{2}$/,
    {
        error: "Năm phải nằm trong khoảng 1000 đến 9999.",
    }
);


// Kiểm tra mã nhân viên được khách hàng chỉ định.
const requestedEmployeeIdSchema = z.number()
    .int()
    .positive()
    .max(4294967295)
    .nullish();


// Kiểm tra dữ liệu đầu vào của chức năng tìm giờ trống.
export const availableTimesSchema = z.object({
    // Không nhận tham số truy vấn ngoài quy định.
    query: z.strictObject({}),

    // Chỉ cho phép những trường phục vụ tìm giờ trống.
    body: z.strictObject({
        petId: selection.petId,

        serviceIds: selection.serviceIds,

        workDate: workDateSchema,

        requestedEmployeeId: requestedEmployeeIdSchema,
    }),
});