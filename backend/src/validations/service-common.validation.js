import { z } from "zod";

// ID trong JSON phải là số nguyên dương thuộc miền INT UNSIGNED.
export const idSchema = z.number({
    error: "ID phải là số"
})
    .int("ID phải là số nguyên")
    .min(1, "ID phải lớn hơn 0")
    .max(4294967295, "ID vượt giới hạn cho phép");

// Kiểm tra chuỗi ID trên URL trước khi chuyển sang số.
export const pathIdSchema = z.string()
    .regex(/^[1-9][0-9]{0,9}$/, "ID không hợp lệ")
    .transform(Number)
    .pipe(idSchema);

// Kiểm tra tham số ID trên đường dẫn có dạng :id.
export const idParamsSchema = z.strictObject({
    id: pathIdSchema
});

// Tạo quy tắc kiểm tra tên theo giới hạn của từng bảng.
export function nameSchema(maxLength) {
    return z.string({
        error: "Tên phải là chuỗi"
    })
        .trim()
        .min(1, "Tên không được để trống")
        .max(
            maxLength,
            `Tên tối đa ${maxLength} ký tự`
        );
}