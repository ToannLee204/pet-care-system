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

// Kiểm tra ID hồ sơ khách hàng theo giới hạn INT UNSIGNED của MySQL
export const customerIdParamsSchema = z.strictObject({
    id: z.string()
        .regex(
            /^[1-9]\d{0,9}$/,
            "ID khách hàng phải là số nguyên dương, không có số 0 ở đầu"
        )
        .transform(Number)
        .pipe(
            z.number()
                .int()
                .max(4294967295, "ID khách hàng vượt quá giới hạn")
        ),
});

// Kiểm tra tham số đầu vào khi lấy chi tiết khách hàng
export const getCustomerByIdSchema = z.object({
    params: customerIdParamsSchema,
});

// Sử dụng lại các quy tắc kiểm tra thông tin khi tạo hồ sơ khách hàng
const profileUpdateBody = createCustomerSchema.shape.body.pick({
    fullName: true,
    email: true,
    gender: true,
    dateOfBirth: true,
    address: true,
}).partial();

// Kiểm tra yêu cầu cập nhật có ít nhất một trường dữ liệu
function hasCustomerUpdates(body) {
    return Object.keys(body).length > 0;
}

// Kiểm tra dung lượng ghi chú theo giới hạn của kiểu TEXT trong MySQL
function fitsNoteColumn(value) {
    return Buffer.byteLength(value, "utf8") <= 65535;
}

// Kiểm tra ID và dữ liệu cập nhật hồ sơ khách hàng dành cho Admin
export const updateCustomerSchema = z.object({
    params: customerIdParamsSchema,

    body: profileUpdateBody.extend({
        note: z.string()
            .trim()
            .min(1)
            .refine(fitsNoteColumn, {
                error: "Ghi chú vượt quá 65.535 byte",
            })
            .nullish(),
    }).refine(hasCustomerUpdates, {
        error: "Cần gửi ít nhất một trường để cập nhật",
    }),
});

// Kiểm tra dữ liệu khách hàng tự cập nhật hồ sơ cá nhân
export const updateMyProfileSchema = z.object({
    query: z.strictObject({}).optional(),

    body: profileUpdateBody.refine(hasCustomerUpdates, {
        error: "Cần gửi ít nhất một trường để cập nhật",
    }),
});