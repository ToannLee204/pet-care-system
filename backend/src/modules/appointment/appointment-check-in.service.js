import { AppError } from "../../errors/app.error.js";
import { USER_ROLES } from "../../constants/user.constant.js";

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

import * as repo from "./appointment-check-in.repository.js";

// Tái sử dụng quy tắc kiểm tra ca làm việc của phần 13.
const rules = createScheduleRules(SLOT_MINUTES);

// Độ dài một khung giờ tính bằng mili giây.
const slotMs = SLOT_MINUTES * 60000;

// Lấy ngày giờ tại Việt Nam để đối chiếu với ca làm việc.
function localTime(date) {
    return new Date(
        date.getTime() + 7 * 3600000
    ).toISOString();
}

// Kiểm tra toàn bộ điều kiện trước khi tiếp nhận thú cưng.
async function prepareServiceWindow(user, id, tx, proposedDuration = null,starting = false) {
    // Kiểm tra quyền người thực hiện.
    if (
        !user?.id ||
        ![USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user.role)
    ) {
        throw new AppError(
            "Bạn không có quyền tiếp nhận thú cưng.",
            403
        );
    }

    // Chỉ nhân viên được phép trực tiếp bắt đầu chăm sóc.
    if (starting && user.role !== USER_ROLES.STAFF) {
        throw new AppError(
            "Chỉ nhân viên được phép bắt đầu chăm sóc.",
            403
        );
    }

    // Giới hạn phạm vi dữ liệu của nhân viên.
    const staffUserId = user.role === USER_ROLES.STAFF
        ? user.id
        : null;

    // Khóa dữ liệu liên quan trong cùng giao dịch.
    const context = await repo.lockCheckInContext(
        id,
        staffUserId,
        tx
    );

    if (!context) {
        throw new AppError(
            "Không tìm thấy lịch hẹn phù hợp.",
            404
        );
    }

    const {
        row,
        employee,
        pet,
        schedules,
        workDate,
    } = context;

    // Kiểm tra trạng thái tương ứng với thao tác hiện tại.
    if (starting) {
        // Thú cưng phải được tiếp nhận trước khi chăm sóc.
        if (
            row.status !== APPOINTMENT_STATUSES.CHECKED_IN ||
            !row.checkedInAt ||
            !row.arrivedAt ||
            row.startedAt !== null
        ) {
            throw new AppError(
                "Lịch hẹn chưa đủ điều kiện bắt đầu chăm sóc.",
                409
            );
        }
    } else {
        // Kiểm tra điều kiện tiếp nhận ban đầu.
        if (
            row.status !== APPOINTMENT_STATUSES.CONFIRMED ||
            row.checkedInAt !== null ||
            row.startedAt !== null
        ) {
            throw new AppError(
                "Lịch hẹn không còn đủ điều kiện tiếp nhận.",
                409
            );
        }
    }

    // Kiểm tra thú cưng và chủ sở hữu.
    if (!pet || pet.customerId !== row.customerId) {
        throw new AppError(
            "Hồ sơ thú cưng không hợp lệ.",
            409
        );
    }

    // Kiểm tra trạng thái và ngày vào làm của nhân viên.
    if (
        employee?.status !== "ACTIVE" ||
        employee.hireDate > workDate
    ) {
        throw new AppError(
            "Nhân viên chưa đủ điều kiện làm việc.",
            409
        );
    }

    // Lấy thời gian máy chủ với độ chính xác đến giây.
    const now = new Date(
        Math.floor(Date.now() / 1000) * 1000
    );

    // Kiểm tra thời điểm thực tế trước khi bắt đầu chăm sóc.
    if (starting) {
        if (now < row.checkedInAt) {
            throw new AppError(
                "Thời điểm bắt đầu không được trước thời điểm tiếp nhận.",
                409
            );
        }

        if (now < row.startTime) {
            throw new AppError(
                "Chưa đến giờ thực hiện dịch vụ.",
                409
            );
        }
    }

    // Chỉ tiếp nhận trong ngày hẹn.
    if (localTime(now).slice(0, 10) !== workDate) {
        throw new AppError(
            "Chỉ được tiếp nhận thú cưng trong ngày hẹn.",
            409
        );
    }

    // Kiểm tra thời điểm khách đã đến nếu có.
    if (
        row.arrivedAt !== null &&
        (
            !row.arrivedAt ||
            row.arrivedAt > now ||
            localTime(row.arrivedAt).slice(0, 10) !== workDate
        )
    ) {
        throw new AppError(
            "Cần kiểm tra lại thời điểm khách đến.",
            409
        );
    }

    // Ưu tiên thời lượng mới khi xác nhận điều chỉnh báo giá.
    const minutes = proposedDuration ?? row.totalDuration;

    if (
        !Number.isInteger(minutes) ||
        minutes <= 0 ||
        minutes % SLOT_MINUTES !== 0
    ) {
        throw new AppError(
            "Thời lượng dịch vụ không hợp lệ.",
            409
        );
    }

    // Khách đến sớm giữ giờ hẹn, khách đến muộn tính từ hiện tại.
    const start = Math.max(
        row.startTime.getTime(),
        now.getTime()
    );

    // Tính giờ kết thúc dự kiến theo thời lượng đã đặt.
    const end = start + minutes * 60000;

    // Làm tròn xuống để xác định khung giờ đầu tiên.
    const first = Math.floor(start / slotMs) * slotMs;

    // Tính số khung giờ thực tế cần giữ.
    const count = Math.ceil((end - first) / slotMs);

    // Kiểm tra ca làm việc liên tục của nhân viên.
    const covered = rules.coversWorkingTime({
        employeeId: row.employeeId,
        workDate,
        schedules,
        startTime: localTime(
            new Date(first)
        ).slice(11, 16),
        requiredSlots: count,
        allowAdjacent: true,
    });

    if (!covered) {
        throw new AppError(
            "Nhân viên không còn đủ thời gian làm việc liên tục.",
            409
        );
    }

    // Tạo danh sách khung giờ cần sử dụng.
    const slotTimes = [];

    for (let time = first; time < end; time += slotMs) {
        slotTimes.push(new Date(time));
    }

    // Kiểm tra trùng lịch của nhân viên và thú cưng.
    const conflict = await repo.findCheckInConflict(
        row,
        slotTimes,
        tx
    );

    if (conflict) {
        throw new AppError(
            "Nhân viên hoặc thú cưng đã có lịch khác trong thời gian này.",
            409
        );
    }

    // Trả dữ liệu đã kiểm tra cho bước tiếp nhận chính thức.
    return {
        row,
        now,
        arrivedAt: row.arrivedAt ?? now,
        serviceStart: new Date(start),
        serviceEnd: new Date(end),
        slotTimes,
    };
}

// Tiếp nhận thú cưng khi thông tin thực tế khớp báo giá đã chốt.
export function checkInAppointment(user, id, body) {
    return runChange(async (tx) => {
        // Kiểm tra quyền, trạng thái, ca làm và khung giờ.
        const plan = await prepareCheckIn(user, id, tx);

        const { row } = plan;

        // Đối chiếu cân nặng và loại lông thực tế.
        if (
            Number(row.weight) !== body.weight ||
            row.furType !== body.furType
        ) {
            throw new AppError(
                "Cần kiểm tra lại báo giá và thời lượng trước khi tiếp nhận.",
                409
            );
        }

        // Lưu kết quả tiếp nhận và lịch sử.
        return repo.saveCheckIn(
            plan,
            user.id,
            tx
        );
    });
}

// Chuẩn bị dữ liệu cho AP18 và AP20 khi tiếp nhận thú cưng.
export function prepareCheckIn(
    user,
    id,
    tx,
    proposedDuration = null
) {
    return prepareServiceWindow(
        user,
        id,
        tx,
        proposedDuration,
        false
    );
}

// Chuẩn bị dữ liệu khi nhân viên bắt đầu chăm sóc.
export function prepareCareStart(user, id, tx) {
    return prepareServiceWindow(
        user,
        id,
        tx,
        null,
        true
    );
}