import {
    Transaction,
    UniqueConstraintError,
} from "sequelize";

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
    APPOINTMENT_STATUSES as S,
} from "../../constants/appointment.constant.js";

import {
    parseAppointmentStart,
    buildAppointmentWindow,
    canBookOnline,
    canCustomerChange,
    getPendingExpiry,
} from "./appointment.rules.js";

import {
    loadAvailabilityDay,
    getFreeEmployeeIds,
    listAvailableTimes,
} from "./appointment-availability.service.js";

import {
    findDailyWorkloads,
} from "./appointment-assignment.repository.js";

import {
    pickLeastLoadedEmployee,
} from "./appointment-assignment.service.js";

import {
    lockBookingEmployee,
} from "./appointment-booking.repository.js";

import {
    findForCancellation as findScoped,
} from "./appointment-decision.repository.js";

import {
    runChange,
    expired,
    expireLocked,
} from "./appointment-decision.service.js";

import * as repo from "./appointment-reschedule.repository.js";

// Xác định phạm vi lịch hẹn được phép thay đổi.
function ownerOf(user) {
    if (
        !Number.isSafeInteger(user?.id) ||
        user.id <= 0
    ) {
        throw new AppError(
            "Tài khoản không hợp lệ",
            401
        );
    }

    // ADMIN được phép xử lý toàn bộ lịch hẹn.
    if (user.role === USER_ROLES.ADMIN) {
        return null;
    }

    // CUSTOMER chỉ được phép xử lý lịch của mình.
    if (user.role === USER_ROLES.CUSTOMER) {
        return user.id;
    }

    throw new AppError(
        "Bạn không có quyền đổi lịch",
        403
    );
}

// Kiểm tra trạng thái lịch hẹn trước khi đổi.
function checkRow(row) {
    if (!row) {
        throw new AppError(
            "Không tìm thấy lịch hẹn",
            404
        );
    }

    // Không cho phép đổi lịch khi khách đã đến cửa hàng.
    if (row.arrivedAt !== null) {
        throw new AppError(
            "Khách hàng đã đến cửa hàng, không thể đổi lịch.",
            409
        );
    }

    if (
        ![
            S.PENDING,
            S.CONFIRMED,
        ].includes(row.status) ||

        row.checkedInAt != null ||

        row.startedAt != null
    ) {
        throw new AppError(
            "Trạng thái hiện tại không cho phép đổi lịch",
            409
        );
    }

    // Kiểm tra hạn giữ chỗ của lịch đang chờ duyệt.
    if (
        row.status === S.PENDING &&
        !Number.isFinite(row.expiredAt?.getTime())
    ) {
        throw new AppError(
            "Hạn giữ chỗ không hợp lệ",
            409
        );
    }
}

// Kiểm tra thời gian còn lại của lịch hẹn cũ.
function checkNotice(row, owner, now) {
    // Không cho đổi lịch khi đã đến giờ bắt đầu.
    if (row.startTime <= now) {
        throw new AppError(
            "Đã đến giờ hẹn",
            409
        );
    }

    // CUSTOMER phải đổi trước giờ hẹn ít nhất 2 tiếng.
    if (
        owner !== null &&
        !canCustomerChange(row, now)
    ) {
        throw new AppError(
            "Khách phải đổi trước giờ hẹn ít nhất 2 tiếng",
            409
        );
    }
}

// Tính dữ liệu giờ trống và loại trừ khung giờ của chính lịch đang đổi.
async function availability(row, workDate, tx) {
    // Đọc ca làm việc và dữ liệu bận theo nghiệp vụ bước 14.6.
    const context = await loadAvailabilityDay(
        {
            workDate,

            // Nếu khách chỉ định nhân viên thì giữ người đang phụ trách.
            requestedEmployeeId:
                row.requestedEmployeeId == null
                    ? null
                    : row.employeeId,

            appointment: row,
        },
        tx
    );

    // Lấy những khung giờ thực sự thuộc lịch hiện tại.
    const slots = await repo.ownSlots(
        row,
        tx
    );

    // Loại trừ khung giờ cũ trong bộ nhớ khi tính giờ trống.
    for (const slot of slots) {
        const ms = slot.slotTime.getTime();

        context.petBusy.delete(ms);

        context.employeeBusy
            .get(row.employeeId)
            ?.delete(ms);
    }

    return context;
}

// Lấy danh sách giờ trống để đổi một lịch hẹn đã tồn tại.
export async function getTimes(
    user,
    id,
    workDate
) {
    const owner = ownerOf(user);

    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },

        async (tx) => {
            // 1. Đọc lịch theo quyền của người đăng nhập.
            const row = await findScoped(
                id,
                owner,
                tx
            );

            checkRow(row);

            const now = new Date();

            // 2. API GET chỉ kiểm tra hạn, không thay đổi dữ liệu.
            if (
                row.status === S.PENDING &&
                expired(row, now)
            ) {
                throw new AppError(
                    "Lịch đã hết hạn chờ xác nhận",
                    409
                );
            }

            // 3. Kiểm tra thời gian được phép đổi lịch.
            checkNotice(
                row,
                owner,
                now
            );

            // 4. Lấy dữ liệu giờ trống sau khi loại trừ lịch hiện tại.
            const context = await availability(
                row,
                workDate,
                tx
            );

            // 5. Loại bỏ giờ cũ và các giờ ngoài phạm vi được đặt.
            const availableTimes =
                listAvailableTimes(context, now)
                    .filter((time) => {
                        const start = parseAppointmentStart(
                            workDate,
                            time
                        );

                        return (
                            +start !== +row.startTime &&
                            canBookOnline(start, now)
                        );
                    });

            // 6. Trả danh sách thời gian phù hợp.
            return {
                id,

                workDate,

                totalDuration: row.totalDuration,

                availableTimes,
            };
        }
    );
}

// Lựa chọn nhân viên phù hợp với thời gian mới.
async function choose(row, input, tx) {
    const {
        workDate,
        time,
    } = input;

    // 1. Đọc dữ liệu giờ trống.
    const context = await availability(
        row,
        workDate,
        tx
    );

    // 2. Tìm nhân viên đủ thời gian thực hiện toàn bộ dịch vụ.
    const ids = getFreeEmployeeIds(
        context,
        time
    );

    // 3. Ưu tiên giữ nguyên nhân viên đang phụ trách.
    if (ids.includes(row.employeeId)) {
        return row.employeeId;
    }

    // 4. Không tự đổi nhân viên nếu khách đã chỉ định.
    if (
        row.requestedEmployeeId != null ||
        !ids.length
    ) {
        return null;
    }

    // 5. Chỉ có một nhân viên phù hợp.
    if (ids.length === 1) {
        return ids[0];
    }

    // 6. Xác định phạm vi ngày làm việc tại Việt Nam.
    const from = parseAppointmentStart(
        workDate,
        "00:00"
    );

    const to = new Date(
        +from + 86400000
    );

    // 7. Lấy khối lượng công việc của các nhân viên phù hợp.
    const rows = await findDailyWorkloads(
        ids,
        from,
        to,
        tx
    );

    // 8. Chọn người có khối lượng công việc thấp nhất.
    return pickLeastLoadedEmployee(
        ids,
        rows
    );
}

// Phát hiện dữ liệu lịch hẹn thay đổi trong khoảng thời gian chờ khóa.
function changed(a, b) {
    return (
        a.status !== b.status ||

        a.petId !== b.petId ||

        a.customerId !== b.customerId ||

        a.employeeId !== b.employeeId ||

        a.requestedEmployeeId !== b.requestedEmployeeId ||

        a.totalDuration !== b.totalDuration ||

        +a.startTime !== +b.startTime ||

        +a.endTime !== +b.endTime ||

        +a.expiredAt !== +b.expiredAt ||

        +a.updatedAt !== +b.updatedAt
    );
}

// Thực hiện đổi lịch trong transaction.
async function move(
    user,
    id,
    owner,
    input,
    tx
) {
    // 1. Đọc lịch hẹn theo quyền truy cập.
    const before = await findScoped(
        id,
        owner,
        tx
    );

    checkRow(before);

    const {
        workDate,
        time,
    } = input;

    // 2. Xác định thời điểm bắt đầu mới.
    const start = parseAppointmentStart(
        workDate,
        time
    );

    let now = new Date();

    let employeeId = null;

    let locked = false;

    // 3. Chỉ tìm nhân viên nếu lịch chưa hết hạn.
    if (
        !(
            before.status === S.PENDING &&
            expired(before, now)
        )
    ) {
        // Kiểm tra thời gian được phép đổi.
        checkNotice(
            before,
            owner,
            now
        );

        // Không cho đổi sang đúng thời gian hiện tại của lịch.
        if (+start === +before.startTime) {
            throw new AppError(
                "Vui lòng chọn giờ khác giờ hiện tại",
                422
            );
        }

        // Kiểm tra giờ mới phải ở tương lai và trong 30 ngày.
        if (!canBookOnline(start, now)) {
            throw new AppError(
                "Giờ mới phải ở tương lai và trong 30 ngày",
                422
            );
        }

        // 4. Khóa thú cưng để hạn chế đặt trùng thời gian.
        if (await repo.lockPet(before, tx)) {
            // 5. Lựa chọn nhân viên phù hợp.
            employeeId = await choose(
                before,
                input,
                tx
            );

            // 6. Khóa nhân viên và các ca làm liên quan.
            if (employeeId != null) {
                locked = await lockBookingEmployee(
                    employeeId,
                    workDate,
                    tx
                );
            }
        }
    }

    // 7. Khóa lịch và kiểm tra lại quyền sở hữu.
    const row = await findScoped(
        id,
        owner,
        tx,
        true
    );

    checkRow(row);

    // 8. Chặn xử lý khi dữ liệu đã bị thay đổi.
    if (changed(before, row)) {
        throw new AppError(
            "Lịch vừa thay đổi. Vui lòng tải lại",
            409
        );
    }

    // 9. Kiểm tra lại nhân viên và giờ trống sau khi khóa.
    const valid =
        locked &&
        (await choose(row, input, tx)) === employeeId;

    // 10. Lấy lại thời điểm hiện tại sau khi hoàn thành kiểm tra.
    now = new Date();

    // 11. Xử lý trường hợp lịch hết hạn trong lúc chờ khóa.
    if (
        row.status === S.PENDING &&
        expired(row, now)
    ) {
        await expireLocked(
            row,
            now,
            tx
        );

        return null;
    }

    // 12. Kiểm tra lại điều kiện thời gian của lịch cũ.
    checkNotice(
        row,
        owner,
        now
    );

    // 13. Kiểm tra lần cuối tính hợp lệ của giờ mới.
    if (
        !valid ||
        !canBookOnline(start, now)
    ) {
        throw new AppError(
            "Giờ mới hoặc phân công không còn phù hợp",
            409
        );
    }

    // 14. Tính thời gian kết thúc bằng thời lượng đã đặt.
    const plan = buildAppointmentWindow(
        workDate,
        time,
        row.totalDuration
    );

    // 15. CUSTOMER đổi lịch phải chờ xác nhận lại.
    // ADMIN giữ trạng thái xác nhận hiện có.
    const pending =
        owner !== null ||
        row.status === S.PENDING;

    // 16. Cập nhật lịch, thay khung giờ và ghi lịch sử.
    return repo.saveMove(
        row,

        {
            employeeId,

            startTime: plan.startTime,

            endTime: plan.endTime,

            status: pending
                ? S.PENDING
                : S.CONFIRMED,

            confirmedAt: pending
                ? null
                : row.confirmedAt,

            expiredAt: pending
                ? getPendingExpiry(
                    plan.startTime,
                    now
                )
                : null,
        },

        plan.slotTimes,

        user.id,

        tx
    );
}

// Thực hiện yêu cầu đổi lịch và xử lý lỗi đồng thời.
export async function reschedule(
    user,
    id,
    input
) {
    const owner = ownerOf(user);

    let data;

    try {
        data = await runChange(
            (tx) => move(
                user,
                id,
                owner,
                input,
                tx
            )
        );
    } catch (error) {
        // Xử lý trường hợp nhân viên hoặc thú cưng
        // vừa bị chiếm khung giờ bởi giao dịch khác.
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Khung giờ vừa được đặt. Vui lòng chọn giờ khác",
                409
            );
        }

        throw error;
    }

    // Lịch hết hạn đã được hủy và commit trước khi báo lỗi.
    if (!data) {
        throw new AppError(
            "Lịch đã hết hạn và được tự động hủy",
            409
        );
    }

    return data;
}