import { z } from "zod";

import {
    EMPLOYEE_SCHEDULE_STATUSES
} from "../../constants/employee-schedule.constant.js";

import {
    idSchema,
    pathIdSchema,
    idParamsSchema
} from "../../validations/service-common.validation.js";

import {
    paginationQuerySchema
} from "../../validations/pagination.validation.js";

import {
    scheduleTextSchema
} from "../../validations/schedule-common.validation.js";

// Kiểm tra trạng thái phân ca nhân viên
const statusSchema = z.enum(
    Object.values(EMPLOYEE_SCHEDULE_STATUSES)
);

// Kiểm tra ngày làm việc theo định dạng DATEONLY
const dateSchema = z.iso.date({
    error: "Ngày không hợp lệ, cần nhập YYYY-MM-DD."
}).regex(
    /^[1-9]/,
    "Năm phải từ 1000 đến 9999."
);

// Kiểm tra dữ liệu phân ca mới cho nhân viên
export const createEmployeeScheduleSchema = z.object({
    body: z.strictObject({
        employeeId: idSchema,

        shiftId: idSchema,

        workDate: dateSchema,

        note: scheduleTextSchema
    })
});

// Kiểm tra khoảng ngày tìm kiếm lịch làm việc
function validDateRange(query) {
    return (
        !query.fromDate ||
        !query.toDate ||
        query.fromDate <= query.toDate
    );
}

// Khai báo bộ lọc dùng chung cho lịch làm việc
const filters = {
    ...paginationQuerySchema.shape,

    fromDate: dateSchema.optional(),

    toDate: dateSchema.optional(),

    status: statusSchema.optional()
};

// Thông báo lỗi khi khoảng ngày tìm kiếm không hợp lệ
const dateError = {
    path: ["toDate"],
    message: "Ngày kết thúc không được trước ngày bắt đầu."
};

// Kiểm tra bộ lọc danh sách phân ca dành cho Admin
export const getEmployeeSchedulesSchema = z.object({
    query: z.strictObject({
        ...filters,

        employeeId: pathIdSchema.optional(),

        shiftId: pathIdSchema.optional()
    }).refine(
        validDateRange,
        dateError
    )
});

// Kiểm tra bộ lọc lịch làm việc cá nhân của nhân viên
export const getMySchedulesSchema = z.object({
    query: z.strictObject({
        ...filters
    }).refine(
        validDateRange,
        dateError
    )
});

// Kiểm tra dữ liệu cho nghỉ hoặc bật lại ca làm việc
export const changeEmployeeScheduleStatusSchema = z.object({
    params: idParamsSchema,

    body: z.strictObject({
        status: statusSchema,

        note: scheduleTextSchema
    })
});

// Kiểm tra dữ liệu thay đổi ca làm việc của nhân viên
export const changeEmployeeScheduleShiftSchema = z.object({
    params: idParamsSchema,

    body: z.strictObject({
        shiftId: idSchema,

        note: scheduleTextSchema
    })
});