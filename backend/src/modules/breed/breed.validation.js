import { z } from "zod";

// Kiểm tra tính hợp lệ của mã loại thú cưng
const petTypeIdSchema = z
    .string({
        error: "Vui lòng cung cấp mã loại thú cưng."
    })
    .regex(/^[1-9][0-9]{0,9}$/, {
        error: "Mã loại thú cưng phải là số nguyên dương, tối đa 10 chữ số và không bắt đầu bằng 0."
    })
    .transform(Number)
    .pipe(
        z.number().max(4294967295, {
            error: "Mã loại thú cưng vượt quá giới hạn cho phép."
        })
    );

// Kiểm tra dữ liệu đầu vào khi lấy danh sách giống theo loại thú cưng
export const getBreedOptionsSchema = z.object({
    query: z.strictObject({
        petTypeId: petTypeIdSchema
    })
});