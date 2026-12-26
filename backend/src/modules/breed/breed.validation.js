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

// Kiểm tra mã giống thú cưng được truyền trên đường dẫn
const breedParamsSchema = z.strictObject({
    id: z
        .string({
            error: "Vui lòng cung cấp mã giống thú cưng."
        })
        .regex(/^[1-9][0-9]{0,9}$/, {
            error: "Mã giống thú cưng không hợp lệ."
        })
        .transform(Number)
        .pipe(
            z.number().max(4294967295, {
                error: "Mã giống thú cưng vượt quá giới hạn cho phép."
            })
        )
});

// Kiểm tra dung lượng mô tả phù hợp với kiểu TEXT trong MySQL
function fitsBreedDescription(value) {
    return Buffer.byteLength(value, "utf8") <= 65535;
}

// Khai báo các trường thông tin được phép nhập của giống thú cưng
const breedBodySchema = z.strictObject({

    // Kiểm tra mã loại thú cưng
    petTypeId: z
        .number({
            error: "Mã loại thú cưng phải là số."
        })
        .int({
            error: "Mã loại thú cưng phải là số nguyên."
        })
        .min(1, {
            error: "Mã loại thú cưng phải lớn hơn 0."
        })
        .max(4294967295, {
            error: "Mã loại thú cưng vượt quá giới hạn cho phép."
        }),

    // Kiểm tra tên giống thú cưng
    name: z
        .string({
            error: "Vui lòng nhập tên giống thú cưng."
        })
        .trim()
        .min(1, {
            error: "Tên giống thú cưng không được để trống."
        })
        .max(100, {
            error: "Tên giống thú cưng không được vượt quá 100 ký tự."
        }),

    // Kiểm tra mô tả đặc điểm của giống thú cưng
    description: z
        .string({
            error: "Mô tả phải là chuỗi ký tự."
        })
        .trim()
        .min(1, {
            error: "Mô tả không được để trống. Sử dụng null để xóa mô tả."
        })
        .refine(fitsBreedDescription, {
            error: "Mô tả không được vượt quá 65.535 byte."
        })
        .nullable()
        .optional()
});

// Kiểm tra dữ liệu đầu vào khi Admin thêm giống thú cưng
export const createBreedSchema = z.object({
    body: breedBodySchema
});

// Kiểm tra yêu cầu cập nhật có ít nhất một trường dữ liệu
function hasBreedUpdates(body) {
    return Object.keys(body).length > 0;
}

// Kiểm tra dữ liệu đầu vào khi Admin cập nhật giống thú cưng
export const updateBreedSchema = z.object({

    // Kiểm tra mã giống trên đường dẫn
    params: breedParamsSchema,

    // Cho phép cập nhật từng trường thông tin
    body: breedBodySchema
        .partial()
        .refine(hasBreedUpdates, {
            error: "Vui lòng cung cấp ít nhất một thông tin cần cập nhật."
        })
});

// Kiểm tra dữ liệu đầu vào khi thay đổi trạng thái giống thú cưng
export const changeBreedStatusSchema = z.object({

    // Kiểm tra mã giống thú cưng
    params: breedParamsSchema,

    // Chỉ cho phép truyền trạng thái hoạt động
    body: z.strictObject({
        status: z.enum(Object.values(BREED_STATUSES), {
            error: "Trạng thái giống phải là ACTIVE hoặc INACTIVE."
        })
    })
});