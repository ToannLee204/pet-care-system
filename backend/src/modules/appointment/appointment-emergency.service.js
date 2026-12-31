import { AppError } from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    createScheduleRules,
} from "../employee-schedule/employee-schedule.rules.js";

import {
    runChange,
} from "./appointment-decision.service.js";

import * as repo
    from "./appointment-emergency.repository.js";

// Tái sử dụng quy tắc kiểm tra ca làm việc.
const rules = createScheduleRules(SLOT_MINUTES);

const slotMs = SLOT_MINUTES * 60000;

// Kiểm tra trạng thái lịch và hai nhân viên liên quan.
function validateEmergencyTransfer(
    context,
    body,
    workDate
) {
    const {
        row,
        oldAccount,
        newAccount,
        newEmployee,
    } = context;

    // Chỉ bàn giao khẩn cấp sau khi đã tiếp nhận.
    if (
        ![
            APPOINTMENT_STATUSES.CHECKED_IN,
            APPOINTMENT_STATUSES.IN_PROGRESS,
        ].includes(row.status)
    ) {
        throw new AppError(
            "Trạng thái lịch không cho phép bàn giao khẩn cấp.",
            409
        );
    }

    // Tài khoản nhân viên cũ phải đang bị khóa.
    if (oldAccount?.status !== "LOCKED") {
        throw new AppError(
            "Tài khoản nhân viên hiện tại chưa bị khóa.",
            409
        );
    }

    // Kiểm tra nhân viên tiếp nhận công việc.
    if (
        newAccount?.status !== "ACTIVE" ||
        newEmployee.status !== "ACTIVE" ||
        newEmployee.hireDate > workDate
    ) {
        throw new AppError(
            "Nhân viên mới không đủ điều kiện nhận bàn giao.",
            409
        );
    }

    // Bảo vệ yêu cầu chỉ định nhân viên của khách hàng.
    if (
        row.requestedEmployeeId !== null &&
        body.approval?.approved !== true
    ) {
        throw new AppError(
            "Cần khách hàng đồng ý thay đổi nhân viên.",
            422
        );
    }
}

// Xác định các khung giờ cần giữ cho nhân viên nhận bàn giao.
function buildRemainingSlots(
    row,
    now,
    workDate,
    employeeId,
    schedules
) {
    const todayOfAppointment = new Date(
        row.startTime.getTime() + 7 * 3600000
    ).toISOString().slice(0, 10);

    if (todayOfAppointment !== workDate) {
        throw new AppError(
            "Cần xử lý riêng lịch chăm sóc đã qua ngày.",
            409
        );
    }

    // Không chuyển các khung giờ đã thực hiện xong.
    const start = Math.max(
        now.getTime(),
        row.startTime.getTime()
    );

    let end;

    if (
        row.status === APPOINTMENT_STATUSES.CHECKED_IN
    ) {
        // Chưa bắt đầu nên phải đủ toàn bộ thời lượng dịch vụ.
        end = start + row.totalDuration * 60000;
    } else {
        // Đang chăm sóc chỉ cần xét thời gian còn lại.
        end = row.endTime.getTime();

        // Nếu đã quá giờ dự kiến, giữ khung hiện tại để tiếp quản.
        if (end <= start) {
            end = (
                Math.floor(start / slotMs) + 1
            ) * slotMs;
        }
    }

    const first = Math.floor(start / slotMs) * slotMs;

    const count = Math.ceil(
        (end - first) / slotMs
    );

    const localStart = new Date(
        first + 7 * 3600000
    ).toISOString().slice(11, 16);

    // Kiểm tra ca làm việc của nhân viên nhận bàn giao.
    const covered = rules.coversWorkingTime({
        employeeId,
        workDate,
        schedules,
        startTime: localStart,
        requiredSlots: count,
        allowAdjacent: true,
    });

    if (!covered) {
        throw new AppError(
            "Nhân viên mới không đủ thời gian nhận bàn giao.",
            409
        );
    }

    const slotTimes = [];

    for (let time = first; time < end; time += slotMs) {
        slotTimes.push(new Date(time));
    }

    return slotTimes;
}

// AP25 - Bàn giao lịch chăm sóc khi tài khoản nhân viên bị khóa.
export function emergencyReassign(user, id, body) {
    if (user.role !== USER_ROLES.ADMIN) {
        throw new AppError(
            "Chỉ quản trị viên được phép bàn giao khẩn cấp.",
            403
        );
    }

    return runChange(async (tx) => {
        const workDate = new Date(
            Date.now() + 7 * 3600000
        ).toISOString().slice(0, 10);

        // Khóa thông tin lịch hẹn và hai nhân viên.
        const context = await repo.lockEmergencyContext(
            id,
            body,
            workDate,
            tx
        );

        const now = new Date(
            Math.floor(Date.now() / 1000) * 1000
        );

        // Kiểm tra lại ngày nếu giao dịch phải chờ khóa.
        const currentDate = new Date(
            now.getTime() + 7 * 3600000
        ).toISOString().slice(0, 10);

        if (workDate !== currentDate) {
            throw new AppError(
                "Ngày làm việc đã thay đổi. Vui lòng thử lại.",
                409
            );
        }

        // Kiểm tra điều kiện bàn giao.
        validateEmergencyTransfer(
            context,
            body,
            workDate
        );

        const {
            row,
            newEmployee,
            schedules,
        } = context;

        // Tính khung giờ còn lại.
        const slotTimes = buildRemainingSlots(
            row,
            now,
            workDate,
            newEmployee.id,
            schedules
        );

        // Kiểm tra xung đột lịch.
        const conflict = await repo.findEmergencyConflict(
            row,
            newEmployee.id,
            slotTimes,
            tx
        );

        if (conflict) {
            throw new AppError(
                "Nhân viên mới hoặc thú cưng đang có lịch khác.",
                409
            );
        }

        // Thực hiện bàn giao và ghi lịch sử.
        return repo.saveEmergencyTransfer(
            context,
            body,
            user.id,
            slotTimes,
            now,
            tx
        );
    });
}

