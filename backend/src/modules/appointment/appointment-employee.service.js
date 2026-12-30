import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    createScheduleRules,
} from "../employee-schedule/employee-schedule.rules.js";

import {
    parseAppointmentStart,
} from "./appointment.rules.js";

import {
    findWorkingEmployees,
} from "./appointment-employee.repository.js";


// Khởi tạo bộ quy tắc ca làm việc dùng chung từ phần 13.
const scheduleRules = createScheduleRules(SLOT_MINUTES);


// Lấy dữ liệu nhân viên và ca làm việc một lần cho ngày cần tìm.
export async function loadEmployeeDay(
    {
        workDate,
        requestedEmployeeId = null,
    },
    transaction
) {
    // Kiểm tra transaction đang được sử dụng.
    if (!transaction || transaction.finished) {
        throw new TypeError(
            "Cần transaction đang hoạt động để đọc ca làm."
        );
    }

    // Tái sử dụng quy tắc kiểm tra ngày hợp lệ của phần 14.3.
    parseAppointmentStart(
        workDate,
        "00:00"
    );

    // Kiểm tra mã nhân viên khi khách hàng có chỉ định.
    if (
        requestedEmployeeId !== null &&
        (
            !Number.isInteger(requestedEmployeeId) ||
            requestedEmployeeId < 1 ||
            requestedEmployeeId > 4294967295
        )
    ) {
        throw new RangeError(
            "Mã nhân viên được yêu cầu không hợp lệ."
        );
    }

    // Truy vấn danh sách nhân viên và toàn bộ ca làm phù hợp.
    const employees = await findWorkingEmployees(
        workDate,
        requestedEmployeeId,
        transaction
    );

    return {
        workDate,
        employees,
    };
}


// Tìm những nhân viên có đủ thời gian làm việc liên tục.
export function getCoveringEmployeeIds(
    day,
    startTime,
    requiredSlots
) {
    // Kiểm tra số khung giờ cần thiết.
    if (
        !Number.isSafeInteger(requiredSlots) ||
        requiredSlots <= 0
    ) {
        throw new RangeError(
            "Số khung giờ phải là số nguyên dương."
        );
    }

    // Kiểm tra ngày và giờ bắt đầu có đúng định dạng.
    parseAppointmentStart(
        day.workDate,
        startTime
    );

    const ids = [];

    // Kiểm tra riêng từng nhân viên.
    for (const employee of day.employees) {
        // Kiểm tra nhân viên có đủ thời gian làm việc liên tục.
        const covered = scheduleRules.coversWorkingTime({
            employeeId: employee.id,

            workDate: day.workDate,

            schedules: employee.schedules,

            startTime,

            requiredSlots,

            // Cho phép ghép các ca liền nhau của cùng nhân viên.
            allowAdjacent: true,
        });

        // Chỉ lưu ID của những nhân viên đủ thời gian.
        if (covered) {
            ids.push(employee.id);
        }
    }

    return ids;
}