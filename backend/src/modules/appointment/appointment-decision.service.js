import { Transaction } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    AppError,
} from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    APPOINTMENT_STATUSES as STATUS,
    APPOINTMENT_ACTIONS as ACTION,
} from "../../constants/appointment.constant.js";

import {
    isPendingExpired,
} from "./appointment.rules.js";

import {
    lockBookingEmployee,
} from "./appointment-booking.repository.js";

import {
    loadEmployeeDay,
    getCoveringEmployeeIds,
} from "./appointment-employee.service.js";

import * as repo from "./appointment-decision.repository.js";

// Chuyển thời điểm lịch hẹn sang ngày và giờ tại Việt Nam.
function localTime(date) {
    const iso = new Date(
        date.getTime() + 7 * 3600000
    ).toISOString();

    return {
        workDate: iso.slice(0, 10),
        time: iso.slice(11, 16),
    };
}

// Kiểm tra lịch hẹn có đủ điều kiện chờ duyệt hay không.
function requirePending(row) {
    if (!row) {
        throw new AppError(
            "Không tìm thấy lịch hẹn",
            404
        );
    }

    if (row.status !== STATUS.PENDING) {
        throw new AppError(
            "Lịch hẹn không còn chờ duyệt",
            409
        );
    }

    if (!Number.isFinite(row.expiredAt?.getTime())) {
        throw new AppError(
            "Lịch thiếu hạn giữ chỗ hợp lệ",
            409
        );
    }
}

// Kiểm tra thời hạn giữ chỗ và thời điểm bắt đầu lịch.
function expired(row, now) {
    return (
        now >= row.startTime ||
        isPendingExpired(row, now)
    );
}

// Hủy lịch đã hết hạn sau khi lịch được khóa và kiểm tra.
async function expireLocked(row, now, tx) {
    const reason = "Quá thời hạn chờ xác nhận lịch hẹn";

    return repo.saveDecision(
        row,

        {
            status: STATUS.CANCELLED,

            expiredAt: null,

            cancelledAt: now,

            cancelReason: reason,
        },

        {
            action: ACTION.EXPIRED,

            changedBy: null,

            note: reason,
        },

        true,

        tx
    );
}

// Kiểm tra nhân viên và toàn bộ khung giờ trước khi xác nhận.
async function canConfirm(row, tx) {
    const {
        workDate,
        time,
    } = localTime(row.startTime);

    // Độ dài một khung giờ tính bằng mili giây.
    const step = SLOT_MINUTES * 60000;

    // Tổng số khung giờ lịch hẹn phải giữ.
    const count = row.totalDuration / SLOT_MINUTES;

    const start = row.startTime.getTime();

    // Kiểm tra tính nhất quán của thời gian và thời lượng.
    if (
        !Number.isInteger(count) ||
        count <= 0 ||
        start % step !== 0 ||
        row.endTime.getTime() !== start + count * step
    ) {
        return false;
    }

    // Đọc lại ngày làm việc của nhân viên đang phụ trách.
    const day = await loadEmployeeDay(
        {
            workDate,

            requestedEmployeeId: row.employeeId,
        },
        tx
    );

    // Kiểm tra nhân viên có đủ ca làm liên tục hay không.
    const ids = getCoveringEmployeeIds(
        day,
        time,
        count
    );

    if (!ids.includes(row.employeeId)) {
        return false;
    }

    // Khóa và đọc các khung giờ đã giữ.
    const slots = await repo.lockSlots(
        row.id,
        tx
    );

    // Kiểm tra đủ số lượng, đúng nhân viên,
    // đúng thú cưng và đúng từng khung giờ liên tiếp.
    return (
        slots.length === count &&
        slots.every(
            (slot, index) =>
                slot.employeeId === row.employeeId &&
                slot.petId === row.petId &&
                slot.slotTime.getTime() ===
                    start + index * step
        )
    );
}

// Xử lý xác nhận hoặc từ chối lịch hẹn trong transaction.
async function decide(user, id, reason, tx) {
    const confirm = reason === null;

    // 1. Đọc trước thông tin lịch hẹn.
    const before = await repo.findTarget(
        id,
        tx
    );

    requirePending(before);

    // 2. Khóa nhân viên và ca làm trước khi khóa lịch hẹn.
    // Giữ thứ tự khóa thống nhất với module phân ca.
    let locked = false;

    if (confirm && !expired(before, new Date())) {
        const {
            workDate,
        } = localTime(before.startTime);

        locked = await lockBookingEmployee(
            before.employeeId,
            workDate,
            tx
        );
    }

    // 3. Khóa lịch và đọc lại dữ liệu mới nhất.
    const row = await repo.lockAppointment(
        id,
        tx
    );

    requirePending(row);

    // 4. Kiểm tra thời hạn ngay sau khi lấy được khóa.
    let now = new Date();

    if (expired(row, now)) {
        return expireLocked(
            row,
            now,
            tx
        );
    }

    // 5. Phát hiện lịch vừa được cập nhật trong lúc chờ khóa.
    if (
        before.employeeId !== row.employeeId ||

        +before.startTime !== +row.startTime ||

        +before.endTime !== +row.endTime ||

        +before.expiredAt !== +row.expiredAt ||

        +before.updatedAt !== +row.updatedAt
    ) {
        throw new AppError(
            "Lịch vừa thay đổi. Vui lòng tải lại",
            409
        );
    }

    // 6. Chỉ kiểm tra phân công và khung giờ khi xác nhận.
    if (confirm) {
        const valid =
            locked &&
            await canConfirm(row, tx);

        // Kiểm tra lại thời hạn sau khi chờ khóa khung giờ.
        now = new Date();

        if (expired(row, now)) {
            return expireLocked(
                row,
                now,
                tx
            );
        }

        if (!valid) {
            throw new AppError(
                "Phân công hoặc khung giờ giữ chỗ không còn hợp lệ",
                409
            );
        }
    }

    // 7. Chuẩn bị dữ liệu cập nhật trạng thái.
    const changes = confirm
        ? {
            status: STATUS.CONFIRMED,

            confirmedAt: now,

            expiredAt: null,
        }
        : {
            status: STATUS.REJECTED,

            cancelReason: reason,

            expiredAt: null,
        };

    // 8. Cập nhật lịch và ghi nhận người thực hiện.
    return repo.saveDecision(
        row,

        changes,

        {
            action: ACTION.STATUS_CHANGED,

            changedBy: user.id,

            note: reason,
        },

        !confirm,

        tx
    );
}

// Quản lý transaction và xử lý lỗi khi duyệt lịch hẹn.
async function runDecision(user, id, reason) {
    // Kiểm tra quyền tại tầng Service.
    if (
        user?.role !== USER_ROLES.ADMIN ||
        !Number.isSafeInteger(user.id) ||
        user.id <= 0
    ) {
        throw new AppError(
            "Bạn không có quyền duyệt lịch hẹn",
            403
        );
    }

    let result;

    try {
        result = await sequelize.transaction(
            {
                isolationLevel:
                    Transaction.ISOLATION_LEVELS.READ_COMMITTED,
            },

            (tx) => decide(
                user,
                id,
                reason,
                tx
            )
        );
    } catch (error) {
        const code =
            error.original?.code ??
            error.parent?.code;

        // Xử lý deadlock và trường hợp chờ khóa quá lâu.
        if (
            [
                "ER_LOCK_DEADLOCK",
                "ER_LOCK_WAIT_TIMEOUT",
            ].includes(code)
        ) {
            throw new AppError(
                "Lịch đang được xử lý. Vui lòng thử lại",
                409
            );
        }

        throw error;
    }

    // Giao dịch hủy lịch hết hạn đã hoàn thành trước khi báo lỗi.
    if (result.status === STATUS.CANCELLED) {
        throw new AppError(
            "Lịch đã hết hạn và được tự động hủy",
            409
        );
    }

    return result;
}

// ADMIN xác nhận lịch và giữ nguyên các khung giờ.
export function confirmAppointment(user, id) {
    return runDecision(
        user,
        id,
        null
    );
}

// ADMIN từ chối lịch có lý do và giải phóng khung giờ.
export async function rejectAppointment(
    user,
    id,
    reason
) {
    // Kiểm tra lại lý do tại tầng nghiệp vụ.
    if (
        typeof reason !== "string" ||
        !reason.trim() ||
        Buffer.byteLength(reason.trim(), "utf8") > 65535
    ) {
        throw new AppError(
            "Lý do từ chối không hợp lệ",
            422
        );
    }

    return runDecision(
        user,
        id,
        reason.trim()
    );
}