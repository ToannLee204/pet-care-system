import { z } from "zod";

import { phoneSchema } from "../../validations/phone.validation.js";

import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

// Lấy ngày hiện tại theo múi giờ Việt Nam
function todayInVietnam() {
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date());
}

// Kiểm tra ngày sinh không nằm trong tương lai
function isNotFuture(value) {
    return value <= todayInVietnam();
}

// Kiểm tra dung lượng dữ liệu phù hợp với kiểu TEXT của MySQL
function fitsText(value) {
    return Buffer.byteLength(value, "utf8") <= 65535;
}

// Kiểm tra ngày sinh phải trước ngày bắt đầu làm việc
function hasValidDates(body) {
    return !body.dateOfBirth || body.dateOfBirth < body.hireDate;
}

// Khai báo schema kiểm tra ngày tháng
const dateSchema = z.iso.date().refine(
    // Kiểm tra giới hạn ngày tối thiểu của MySQL
    (value) => value >= "1000-01-01",
    "Ngày phải từ năm 1000 trở đi"
);

// Khai báo schema kiểm tra dữ liệu tạo nhân viên
export const createEmployeeSchema = z.object({
    body: z.strictObject({
        email: z
            .string()
            .trim()
            .toLowerCase()
            .max(255, "Email không được vượt quá 255 ký tự")
            .pipe(z.email("Email không hợp lệ")),

        password: z
            .string()
            .min(15, "Mật khẩu phải có ít nhất 15 ký tự")
            .max(128, "Mật khẩu không được vượt quá 128 ký tự"),

        employeeCode: z
            .string()
            .trim()
            .toUpperCase()
            .min(1, "Mã nhân viên không được để trống")
            .max(20, "Mã nhân viên không được vượt quá 20 ký tự"),

        fullName: z
            .string()
            .trim()
            .min(1, "Họ tên không được để trống")
            .max(100, "Họ tên không được vượt quá 100 ký tự"),

        phone: phoneSchema,

        hireDate: dateSchema,

        gender: z
            .enum(["MALE", "FEMALE", "OTHER"])
            .nullish(),

        dateOfBirth: dateSchema
            .refine(
                isNotFuture,
                "Ngày sinh không được nằm trong tương lai"
            )
            .nullish(),

        address: z
            .string()
            .trim()
            .min(1, "Địa chỉ không được để trống")
            .max(500, "Địa chỉ không được vượt quá 500 ký tự")
            .nullish(),

        description: z
            .string()
            .trim()
            .refine(
                fitsText,
                "Mô tả không được vượt quá 65535 byte"
            )
            .nullish(),
    }).refine(hasValidDates, {
        path: ["dateOfBirth"],
        message: "Ngày sinh phải trước ngày bắt đầu làm việc",
    }),

    query: z.strictObject({}),
});

// Kiểm tra các tham số tìm kiếm, lọc và phân trang nhân viên
export const getEmployeesSchema = z.object({
    query: paginationQuerySchema.extend({
        search: z
            .string()
            .trim()
            .max(255, "Từ khóa tìm kiếm không được vượt quá 255 ký tự")
            .optional(),

        status: z
            .enum([
                EMPLOYEE_STATUSES.ACTIVE,
                EMPLOYEE_STATUSES.INACTIVE,
            ])
            .optional(),
    }).strict(),
});

// Kiểm tra ID nhân viên theo kiểu INT UNSIGNED của MySQL
const employeeIdParamsSchema = z.strictObject({
    id: z
        .string()
        .regex(
            /^[1-9][0-9]*$/,
            "ID nhân viên phải là số nguyên dương, không có số 0 ở đầu"
        )
        .transform(Number)
        .pipe(
            z.number()
                .int()
                .min(1)
                .max(
                    4294967295,
                    "ID nhân viên vượt quá giới hạn cho phép"
                )
        ),
});

// Kiểm tra dữ liệu đầu vào của API xem chi tiết nhân viên
export const getEmployeeByIdSchema = z.object({
    params: employeeIdParamsSchema,
    query: z.strictObject({}),
});

// Tái sử dụng các quy tắc kiểm tra từng trường khi tạo nhân viên
const employeeFields = createEmployeeSchema.shape.body.shape;

// Kiểm tra yêu cầu có ít nhất một trường cần cập nhật
function hasEmployeeUpdates(body) {
    return Object.keys(body).length > 0;
}

// Kiểm tra dữ liệu cập nhật hồ sơ nhân viên
export const updateEmployeeSchema = z.object({
    params: employeeIdParamsSchema,

    query: z.strictObject({}),

    body: z.strictObject({
        fullName: employeeFields.fullName.optional(),

        phone: employeeFields.phone.optional(),

        gender: employeeFields.gender,

        dateOfBirth: employeeFields.dateOfBirth,

        address: employeeFields.address,

        hireDate: employeeFields.hireDate.optional(),

        description: employeeFields.description,
    }).refine(
        hasEmployeeUpdates,
        "Cần gửi ít nhất một trường để cập nhật"
    ),
});

// Kiểm tra dữ liệu thay đổi trạng thái làm việc của nhân viên
export const changeEmployeeStatusSchema = z.object({
    params: employeeIdParamsSchema,

    query: z.strictObject({}),

    body: z.strictObject({
        status: z.enum([
            EMPLOYEE_STATUSES.ACTIVE,
            EMPLOYEE_STATUSES.INACTIVE,
        ]),
    }),
});