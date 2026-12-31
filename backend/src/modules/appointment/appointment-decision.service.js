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
    APPOINTMENT_LIMITS,
} from "../../constants/appointment.constant.js";

import {
    isPendingExpired,
    canCustomerChange,
    canMarkNoShow,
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
export function expired(row, now) {
    return (
        now >= row.startTime ||
        isPendingExpired(row, now)
    );
}

// Hủy lịch đã hết hạn sau khi lịch được khóa và kiểm tra.
export async function expireLocked(row, now, tx) {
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

// Quản lý transaction dùng chung cho xác nhận,
// từ chối và hủy lịch hẹn.
export async function runChange(work) {
    try {
        return await sequelize.transaction(
            {
                isolationLevel:
                    Transaction.ISOLATION_LEVELS.READ_COMMITTED,
            },
            work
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
}

// Chỉ ADMIN được xác nhận hoặc từ chối lịch hẹn.
async function runDecision(user, id, reason) {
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

    const result = await runChange(
        (tx) => decide(
            user,
            id,
            reason,
            tx
        )
    );

    // AP09 và AP10 chỉ trả CANCELLED khi hệ thống xử lý hết hạn.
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

// Kiểm tra lịch hẹn có được phép hủy hay không.
function requireCancellable(row) {
    // Lịch không tồn tại hoặc nằm ngoài phạm vi quyền.
    if (!row) {
        throw new AppError(
            "Không tìm thấy lịch hẹn",
            404
        );
    }

    // Chỉ cho phép hủy lịch đang chờ duyệt hoặc đã xác nhận.
    if (
        ![
            STATUS.PENDING,
            STATUS.CONFIRMED,
        ].includes(row.status) ||

        row.checkedInAt != null ||

        row.startedAt != null
    ) {
        throw new AppError(
            "Lịch hẹn không còn được phép hủy",
            409
        );
    }

    // Kiểm tra tính hợp lệ của hạn giữ chỗ đối với lịch chờ duyệt.
    if (row.status === STATUS.PENDING) {
        requirePending(row);
    }
}

// Thực hiện nghiệp vụ hủy lịch trong transaction.
async function cancelInTransaction(
    user,
    id,
    reason,
    tx
) {
    // 1. Xác định người yêu cầu có phải CUSTOMER hay không.
    const customer =
        user.role === USER_ROLES.CUSTOMER;

    // CUSTOMER bị giới hạn theo tài khoản đăng nhập.
    // ADMIN được phép xử lý toàn bộ lịch.
    const owner = customer
        ? user.id
        : null;

    // 2. Đọc trước lịch hẹn theo phạm vi quyền.
    const before = await repo.findForCancellation(
        id,
        owner,
        tx
    );

    requireCancellable(before);

    // 3. Khóa lịch và kiểm tra lại quyền truy cập.
    const row = await repo.findForCancellation(
        id,
        owner,
        tx,
        true
    );

    requireCancellable(row);

    // 4. Lấy thời điểm hiện tại sau khi lấy được khóa.
    const now = new Date();

    // 5. Ưu tiên xử lý lịch PENDING đã hết hạn.
    if (
        row.status === STATUS.PENDING &&
        expired(row, now)
    ) {
        await expireLocked(
            row,
            now,
            tx
        );

        return {
            autoExpired: true,
        };
    }

    // 6. Kiểm tra lịch vừa được thay đổi trong lúc chờ khóa.
    if (
        before.status !== row.status ||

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

    // 7. CUSTOMER chỉ được hủy trước giờ hẹn ít nhất 2 tiếng.
    if (
        customer &&
        !canCustomerChange(row, now)
    ) {
        throw new AppError(
            "Khách hàng phải hủy trước giờ hẹn ít nhất 2 tiếng",
            409
        );
    }

    // 8. Kiểm tra lý do hủy sát giờ của ADMIN.
    const notice =
        APPOINTMENT_LIMITS.CUSTOMER_CHANGE_NOTICE_MINUTES *
        60000;

    if (
        !customer &&

        row.startTime.getTime() - now.getTime() < notice &&

        !reason
    ) {
        throw new AppError(
            "ADMIN cần nhập lý do khi hủy sát hoặc sau giờ hẹn",
            422
        );
    }

    // 9. Ghi nhận nội dung hủy lịch.
    const note = reason ?? (
        customer
            ? "Khách hàng chủ động hủy lịch"
            : "Cửa hàng chủ động hủy lịch"
    );

    // 10. Cập nhật trạng thái, giải phóng khung giờ
    // và ghi lịch sử thay đổi.
    const data = await repo.saveDecision(
        row,

        {
            status: STATUS.CANCELLED,

            cancelledAt: now,

            cancelReason: note,

            expiredAt: null,
        },

        {
            action: ACTION.STATUS_CHANGED,

            changedBy: user.id,

            note,
        },

        true,

        tx
    );

    return {
        autoExpired: false,
        data,
    };
}

// CUSTOMER hủy lịch của mình hoặc ADMIN hủy lịch cho khách.
export async function cancelAppointment(
    user,
    id,
    reason
) {
    // Kiểm tra quyền truy cập tại tầng nghiệp vụ.
    if (
        !Number.isSafeInteger(user?.id) ||
        user.id <= 0 ||

        ![
            USER_ROLES.ADMIN,
            USER_ROLES.CUSTOMER,
        ].includes(user.role)
    ) {
        throw new AppError(
            "Bạn không có quyền hủy lịch hẹn",
            403
        );
    }

    // Kiểm tra lại lý do nếu người dùng có cung cấp.
    if (
        reason !== undefined && (
            typeof reason !== "string" ||

            !reason.trim() ||

            Buffer.byteLength(reason.trim(), "utf8") > 65535
        )
    ) {
        throw new AppError(
            "Lý do hủy không hợp lệ",
            422
        );
    }

    // Thực hiện toàn bộ nghiệp vụ trong cùng transaction.
    const result = await runChange(
        (tx) => cancelInTransaction(
            user,
            id,
            reason?.trim(),
            tx
        )
    );

    // Chỉ báo lỗi hết hạn sau khi giao dịch đã commit.
    if (result.autoExpired) {
        throw new AppError(
            "Lịch đã hết hạn và được tự động hủy",
            409
        );
    }

    return result.data;
}

// ADMIN hoặc STAFF đánh dấu khách hàng không đến.
export async function markNoShow(
    user,
    id,
    note
) {
    // 1. Kiểm tra quyền tại tầng nghiệp vụ.
    if (
        !Number.isSafeInteger(user?.id) ||

        user.id <= 0 ||

        ![
            USER_ROLES.ADMIN,
            USER_ROLES.STAFF,
        ].includes(user.role)
    ) {
        throw new AppError(
            "Bạn không có quyền đánh dấu vắng mặt",
            403
        );
    }

    // 2. Kiểm tra ghi chú nếu người dùng cung cấp.
    if (
        note !== undefined && (
            typeof note !== "string" ||

            !note.trim() ||

            Buffer.byteLength(
                note.trim(),
                "utf8"
            ) > 65535
        )
    ) {
        throw new AppError(
            "Ghi chú không hợp lệ",
            422
        );
    }

    // 3. Thực hiện toàn bộ nghiệp vụ trong transaction.
    return runChange(async (tx) => {
        // ADMIN được xử lý mọi lịch.
        // STAFF chỉ được xử lý lịch đang được phân công.
        const row =
            user.role === USER_ROLES.ADMIN
                ? await repo.lockAppointment(
                    id,
                    tx
                )
                : await repo.lockAssignedAppointment(
                    id,
                    user.id,
                    tx
                );

        // 4. Kiểm tra lịch tồn tại và thuộc phạm vi quyền.
        if (!row) {
            throw new AppError(
                "Không tìm thấy lịch hẹn",
                404
            );
        }

        // 5. Chỉ được đánh dấu lịch đã xác nhận.
        if (row.status !== STATUS.CONFIRMED) {
            throw new AppError(
                "Chỉ được đánh dấu vắng mặt với lịch đã xác nhận",
                409
            );
        }

        // 6. Kiểm tra thú cưng chưa được tiếp nhận hoặc chăm sóc.
        if (
            row.checkedInAt != null ||

            row.startedAt != null
        ) {
            throw new AppError(
                "Thú cưng đã được tiếp nhận hoặc bắt đầu chăm sóc",
                409
            );
        }

        // 7. Lấy thời điểm hiện tại sau khi khóa lịch.
        const now = new Date();

        // Không được đánh dấu vắng mặt khi khách đã đến cửa hàng.
        if (row.arrivedAt !== null) {
            throw new AppError(
                "Khách hàng đã đến cửa hàng, không thể đánh dấu vắng mặt.",
                409
            );
        }

        // 8. Kiểm tra thời gian chờ khách.
        if (!canMarkNoShow(row, now)) {
            const minutes =
                APPOINTMENT_LIMITS.NO_SHOW_GRACE_MINUTES;

            throw new AppError(
                `Cần chờ ít nhất ${minutes} phút kể từ giờ hẹn`,
                409
            );
        }

        // 9. Cập nhật trạng thái, giải phóng khung giờ
        // và ghi nhận người thực hiện.
        return repo.saveDecision(
            row,

            {
                status: STATUS.NO_SHOW,

                expiredAt: null,
            },

            {
                action: ACTION.STATUS_CHANGED,

                changedBy: user.id,

                note: note?.trim() ?? null,
            },

            // Giải phóng toàn bộ khung giờ của lịch.
            true,

            tx
        );
    });
}

// Kiểm tra hai thời điểm có cùng ngày theo giờ Việt Nam.
function sameBusinessDay(a, b) {
    const offset = 7 * 60 * 60 * 1000;
    const dayMs = 24 * 60 * 60 * 1000;

    const firstDay = Math.floor(
        (new Date(a).getTime() + offset) / dayMs
    );

    const secondDay = Math.floor(
        (new Date(b).getTime() + offset) / dayMs
    );

    return firstDay === secondDay;
}

// Xác nhận khách hàng và thú cưng đã đến cửa hàng.
export async function markArrival(user, id) {
    // Kiểm tra vai trò người thực hiện.
    if (![USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user.role)) {
        throw new AppError(
            "Bạn không có quyền xác nhận khách đến.",
            403
        );
    }

    // Khóa lịch hẹn và thực hiện trong cùng giao dịch.
    return runChange(async (tx) => {
        // Nhân viên chỉ được thao tác trên lịch đang được giao.
        const row = user.role === USER_ROLES.ADMIN
            ? await repo.lockAppointment(id, tx)
            : await repo.lockAssignedAppointment(id, user.id, tx);

        // Kiểm tra lịch hẹn tồn tại và thuộc phạm vi được phép.
        if (!row) {
            throw new AppError(
                "Không tìm thấy lịch hẹn.",
                404
            );
        }

        // Chỉ xác nhận khách đến đối với lịch đã được duyệt.
        if (row.status !== "CONFIRMED") {
            throw new AppError(
                "Chỉ được xác nhận khách đến khi lịch đã được xác nhận.",
                409
            );
        }

        // Ngăn xác nhận lại khi đã tiếp nhận hoặc bắt đầu chăm sóc.
        if (row.checkedInAt || row.startedAt) {
            throw new AppError(
                "Thú cưng đã được tiếp nhận hoặc đang chăm sóc.",
                409
            );
        }

        // Không cho phép ghi nhận khách đến nhiều lần.
        if (row.arrivedAt !== null) {
            throw new AppError(
                "Khách hàng đã được ghi nhận có mặt.",
                409
            );
        }

        // Lấy thời gian máy chủ với độ chính xác đến giây.
        const arrivedAt = new Date(
            Math.floor(Date.now() / 1000) * 1000
        );

        // Chỉ ghi nhận khách đến trong ngày hẹn.
        if (!sameBusinessDay(row.startTime, arrivedAt)) {
            throw new AppError(
                "Chỉ được xác nhận khách đến trong ngày hẹn.",
                409
            );
        }

        // Cập nhật thời điểm có mặt và lịch sử.
        await repo.saveArrival(
            row,
            arrivedAt,
            user.id,
            tx
        );

        return {
            id: row.id,
            status: row.status,
            arrivedAt,
        };
    });
}