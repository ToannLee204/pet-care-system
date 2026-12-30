import { z } from "zod";

import {
    SHIFT_STATUSES
} from "../../constants/shift.constant.js";

import {
    SLOT_MINUTES
} from "../../constants/service-price.constant.js";

import {
    idParamsSchema
} from "../../validations/service-common.validation.js";

import {
    paginationQuerySchema
} from "../../validations/pagination.validation.js";

import {
    scheduleTextSchema
} from "../../validations/schedule-common.validation.js";

import {
    createScheduleRules
} from "../employee-schedule/employee-schedule.rules.js";

// Khởi tạo bộ quy tắc thời gian ca làm việc
const rules = createScheduleRules(SLOT_MINUTES);

// Kiểm tra trạng thái hoạt động của ca làm việc
const statusSchema = z.enum(
    Object.values(SHIFT_STATUSES)
);

// Chuẩn hóa thời gian về định dạng HH:mm:ss của MySQL
function normalizeTime(value) {
    return value.length === 5
        ? value + ":00"
        : value;
}

// Kiểm tra định dạng và khung giờ làm việc
const timeSchema = z.string()
    .refine(rules.isValidShiftTime, {
        message: `Giờ phải theo bước ${SLOT_MINUTES} phút, dạng HH:mm hoặc HH:mm:00.`
    })
    .transform(normalizeTime);

// Khai báo các trường thông tin của ca làm việc
const shiftBody = z.strictObject({
    name: z.string()
        .trim()
        .min(1, "Tên ca không được để trống.")
        .max(100, "Tên ca tối đa 100 ký tự."),

    startTime: timeSchema,

    endTime: timeSchema,

    description: scheduleTextSchema
});

// Kiểm tra giờ bắt đầu phải nhỏ hơn giờ kết thúc
function validRange(body) {
    // Khi cập nhật một mốc giờ, Service sẽ kiểm tra cùng dữ liệu cũ
    if (
        body.startTime === undefined ||
        body.endTime === undefined
    ) {
        return true;
    }

    return rules.isValidShiftRange(body);
}

// Kiểm tra yêu cầu cập nhật có ít nhất một trường dữ liệu
function hasChanges(body) {
    return Object.keys(body).length > 0;
}

// Thông báo lỗi khi khoảng thời gian không hợp lệ
const rangeError = {
    path: ["endTime"],
    message: "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày."
};

// Kiểm tra dữ liệu tạo mới ca làm việc
export const createShiftSchema = z.object({
    body: shiftBody.refine(
        validRange,
        rangeError
    )
});

// Kiểm tra dữ liệu tìm kiếm và phân trang ca làm việc
export const getShiftsSchema = z.object({
    query: z.strictObject({
        ...paginationQuerySchema.shape,

        search: z.string()
            .trim()
            .max(100, "Từ khóa tối đa 100 ký tự.")
            .optional(),

        status: statusSchema.optional()
    })
});

// Kiểm tra ID khi xem chi tiết ca làm việc
export const getShiftByIdSchema = z.object({
    params: idParamsSchema
});

// Kiểm tra dữ liệu cập nhật thông tin ca làm việc
export const updateShiftSchema = z.object({
    params: idParamsSchema,

    body: shiftBody
        .partial()
        .refine(hasChanges, {
            message: "Cần ít nhất một trường để cập nhật."
        })
        .refine(
            validRange,
            rangeError
        )
});

// Kiểm tra dữ liệu thay đổi trạng thái ca làm việc
export const changeShiftStatusSchema = z.object({
    params: idParamsSchema,

    body: z.strictObject({
        status: statusSchema
    })
});