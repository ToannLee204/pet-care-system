import { z } from "zod";
import { paginationQuerySchema } from "../../validations/pagination.validation.js";
import { BREED_STATUSES } from "../../constants/breed.constant.js";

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

// Kiểm tra dữ liệu đầu vào khi Admin lấy danh sách giống thú cưng
export const getBreedsSchema = z.object({
    query: paginationQuerySchema.extend({

        // Kiểm tra từ khóa tìm kiếm theo tên giống thú cưng
        search: z
            .string()
            .trim()
            .max(100, {
                error: "Tên giống tìm kiếm không được vượt quá 100 ký tự."
            })
            .optional(),

        // Kiểm tra mã loại thú cưng khi sử dụng bộ lọc
        petTypeId: petTypeIdSchema.optional(),

        // Kiểm tra trạng thái hoạt động của giống thú cưng
        status: z
            .enum(Object.values(BREED_STATUSES), {
                error: "Trạng thái giống phải là ACTIVE hoặc INACTIVE."
            })
            .optional()

    }).strict()
});