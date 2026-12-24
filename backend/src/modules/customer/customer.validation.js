import { z } from "zod";
import { phoneSchema } from "../../validations/phone.validation.js";
import { paginationQuerySchema } from "../../validations/pagination.validation.js";

//
export const lookupCustomerSchema = z.object({
    query: z.strictObject({
        phone: phoneSchema,
    }),
});

const vietnamDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
});

// Kiểm tra ngày sinh hợp lệ theo ngày hiện tại tại Việt Nam
function isValidBirthDate(value) {
    return value >= "1000-01-01" && value <= vietnamDate.format(new Date());
}

// Kiểm tra dữ liệu đầu vào khi tạo hồ sơ khách hàng
export const createCustomerSchema = z.object({
    body: z.strictObject({
        fullName: z.string()
            .trim()
            .min(1)
            .max(100),

        phone: phoneSchema,

        email: z.string()
            .trim()
            .max(255)
            .pipe(z.email())
            .nullish(),

        gender: z.enum(["MALE", "FEMALE", "OTHER"])
            .nullish(),

        dateOfBirth: z.iso.date()
            .refine(isValidBirthDate, {
                error: "Ngày sinh phải từ 1000-01-01 đến hôm nay",
            })
            .nullish(),

        address: z.string()
            .trim()
            .min(1)
            .max(500)
            .nullish(),
    }),
});

// Kiểm tra phân trang và từ khóa tìm kiếm của danh sách khách hàng
export const getCustomersSchema = z.object({
    query: paginationQuerySchema.extend({
        search: z.string()
            .trim()
            .max(255)
            .optional(),
    }).strict(),
});