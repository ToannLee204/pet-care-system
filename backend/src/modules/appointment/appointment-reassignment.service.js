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
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    loadEmployeeDay,
    getCoveringEmployeeIds,
} from "./appointment-employee.service.js";

import {
    lockBookingEmployee,
} from "./appointment-booking.repository.js";

import {
    lockPet,
} from "./appointment-reschedule.repository.js";

import {
    lockAppointment,
    lockSlots,
} from "./appointment-decision.repository.js";

import {
    expired,
    expireLocked,
    runChange,
} from "./appointment-decision.service.js";

import * as repo from "./appointment-reassignment.repository.js";

// Kiểm tra quyền điều chuyển nhân viên tại tầng nghiệp vụ.
function requireAdmin(user) {
    if (
        user?.role !== USER_ROLES.ADMIN ||

        !Number.isSafeInteger(user.id) ||

        user.id <= 0
    ) {
        throw new AppError(
            "Bạn không có quyền điều chuyển nhân viên",
            403
        );
    }
}

// Kiểm tra trạng thái lịch trước khi thay đổi nhân viên.
function checkRow(row) {
    if (!row) {
        throw new AppError(
            "Không tìm thấy lịch hẹn",
            404
        );
    }

    // Chỉ cho phép điều chuyển lịch chưa tiếp nhận.
    if (
        ![
            S.PENDING,
            S.CONFIRMED,
        ].includes(row.status) ||

        row.checkedInAt != null ||

        row.startedAt != null
    ) {
        throw new AppError(
            "Lịch không còn được phép đổi nhân viên",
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

// Tính số khung giờ cần thiết cho toàn bộ lịch hẹn.
// Hỗ trợ cả lịch tại quầy bắt đầu không tròn 15 phút.
function windowOf(row) {
    const step = SLOT_MINUTES * 60000;

    // Làm tròn xuống khung giờ đầu tiên cần giữ.
    const first =
        Math.floor(+row.startTime / step) * step;

    // Tính đủ số khung giờ giao với lịch hẹn.
    const count = Math.ceil(
        (+row.endTime - first) / step
    );

    // Chuyển sang thời gian tại Việt Nam.
    const local = new Date(
        first + 7 * 3600000
    ).toISOString();

    return {
        workDate: local.slice(0, 10),

        time: local.slice(11, 16),

        first,

        step,

        count,
    };
}

// Kiểm tra khung giờ cũ và tìm nhân viên phù hợp.
async function candidates(
    row,
    slots,
    targetId,
    tx
) {
    const w = windowOf(row);

    // 1. Kiểm tra dữ liệu các khung giờ hiện tại.
    if (
        row.endTime <= row.startTime ||

        slots.length !== w.count ||

        slots.some(
            (slot, index) =>
                slot.employeeId !== row.employeeId ||

                slot.petId !== row.petId ||

                +slot.slotTime !==
                    w.first + index * w.step
        )
    ) {
        throw new AppError(
            "Khung giờ hiện tại không khớp với lịch hẹn",
            409
        );
    }

    // 2. Lấy nhân viên và ca làm trong ngày.
    const day = await loadEmployeeDay(
        {
            workDate: w.workDate,

            requestedEmployeeId: targetId,
        },
        tx
    );

    // 3. Lọc nhân viên có đủ thời gian làm việc liên tục.
    const ids = getCoveringEmployeeIds(
        day,
        w.time,
        w.count
    ).filter(
        (id) =>
            id !== row.employeeId &&

            (
                targetId === null ||
                id === targetId
            )
    );

    // 4. Loại bỏ các nhân viên đã có lịch giao nhau.
    return repo.freeEmployees(
        ids,

        slots.map(
            (slot) => slot.slotTime
        ),

        tx
    );
}

// ADMIN xem danh sách nhân viên có thể nhận thay lịch hẹn.
export async function getOptions(user, id) {
    requireAdmin(user);

    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },

        async (tx) => {
            // 1. Đọc thông tin lịch hẹn.
            const row = await repo.findAppointment(
                id,
                tx
            );

            checkRow(row);

            const now = new Date();

            // 2. Không cho điều chuyển lịch hết hạn hoặc đã kết thúc.
            if (
                row.endTime <= now ||

                (
                    row.status === S.PENDING &&
                    expired(row, now)
                )
            ) {
                throw new AppError(
                    "Lịch đã hết thời gian điều chuyển",
                    409
                );
            }

            // 3. Lấy mã lịch sử mới nhất.
            const expectedHistoryId =
                await repo.latestHistoryId(
                    id,
                    tx
                );

            if (!expectedHistoryId) {
                throw new AppError(
                    "Lịch thiếu lịch sử",
                    409
                );
            }

            // 4. Đọc các khung giờ mà lịch đang giữ.
            const slots = await repo.readSlots(
                id,
                tx
            );

            // 5. Trả danh sách nhân viên phù hợp.
            return {
                id,

                expectedHistoryId,

                employeeId: row.employeeId,

                requestedEmployeeId:
                    row.requestedEmployeeId,

                requiresApproval:
                    row.requestedEmployeeId != null,

                startTime: row.startTime,

                endTime: row.endTime,

                employees: await candidates(
                    row,
                    slots,
                    null,
                    tx
                ),
            };
        }
    );
}

// Kiểm tra nhân viên mới và sự đồng ý của khách hàng.
function checkApproval(row, input) {
    // Không cho phép chuyển sang chính nhân viên hiện tại.
    if (input.employeeId === row.employeeId) {
        throw new AppError(
            "Nhân viên này đang phụ trách lịch",
            409
        );
    }

    // Nếu khách đã chỉ định người thì phải có sự đồng ý.
    if (
        row.requestedEmployeeId != null &&
        !input.approval
    ) {
        throw new AppError(
            "Cần có sự đồng ý của khách trước khi đổi người",
            422
        );
    }

    // Kiểm tra tính hợp lệ của thông tin xác nhận.
    if (
        input.approval && (
            input.approval.approved !== true ||

            ![
                "PHONE",
                "IN_PERSON",
            ].includes(input.approval.channel)
        )
    ) {
        throw new AppError(
            "Thông tin đồng ý không hợp lệ",
            422
        );
    }
}

// Điều chuyển nhân viên trong cùng một giao dịch MySQL.
async function change(
    user,
    id,
    input,
    tx
) {
    // 1. Đọc trước thông tin lịch hẹn.
    const before = await repo.findAppointment(
        id,
        tx
    );

    checkRow(before);

    const target = input.employeeId;

    let locked = false;

    // 2. Chỉ khóa dữ liệu phân công nếu lịch chưa hết hạn.
    if (
        !(
            before.status === S.PENDING &&
            expired(before, new Date())
        )
    ) {
        // Khóa thú cưng theo thứ tự đã dùng khi đặt và đổi lịch.
        if (await lockPet(before, tx)) {
            // Khóa nhân viên cũ và mới.
            await repo.lockPair(
                before.employeeId,
                target,
                tx
            );

            // Khóa ca làm việc của nhân viên nhận thay.
            locked = await lockBookingEmployee(
                target,
                windowOf(before).workDate,
                tx
            );
        }
    }

    // 3. Khóa lịch và đọc dữ liệu mới nhất.
    const row = await lockAppointment(
        id,
        tx
    );

    checkRow(row);

    let now = new Date();

    // 4. Xử lý lịch đã hết hạn giữ chỗ.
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

    // 5. Kiểm tra dữ liệu ADMIN đã xem còn mới hay không.
    const latest = await repo.latestHistoryId(
        id,
        tx
    );

    if (
        latest !== input.expectedHistoryId ||

        row.employeeId !== before.employeeId ||

        row.petId !== before.petId ||

        +row.startTime !== +before.startTime ||

        +row.endTime !== +before.endTime ||

        row.status !== before.status
    ) {
        throw new AppError(
            "Lịch đã thay đổi. Hãy tải lại danh sách nhân viên",
            409
        );
    }

    // 6. Kiểm tra sự đồng ý của khách hàng.
    checkApproval(
        row,
        input
    );

    // 7. Khóa toàn bộ khung giờ của lịch hiện tại.
    const slots = await lockSlots(
        id,
        tx
    );

    // 8. Kiểm tra lại nhân viên nhận thay.
    const people = locked
        ? await candidates(
            row,
            slots,
            target,
            tx
        )
        : [];

    // 9. Lấy lại thời gian sau khi chờ khóa.
    now = new Date();

    // Kiểm tra lại trường hợp lịch hết hạn trong lúc xử lý.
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

    // 10. Nhân viên mới phải còn đủ điều kiện.
    if (
        row.endTime <= now ||

        !people.some(
            (employee) => employee.id === target
        )
    ) {
        throw new AppError(
            "Lịch hoặc nhân viên không còn đủ điều kiện",
            409
        );
    }

    // 11. Điều chuyển nhân viên và giữ nguyên các khung giờ.
    return repo.transfer(
        row,

        slots.map(
            (slot) => slot.slotTime
        ),

        input,

        user.id,

        now,

        tx
    );
}

// Xử lý yêu cầu thay đổi nhân viên phụ trách.
export async function reassign(
    user,
    id,
    input
) {
    requireAdmin(user);

    let result;

    try {
        result = await runChange(
            (tx) => change(
                user,
                id,
                input,
                tx
            )
        );
    } catch (error) {
        // Nhân viên mới có thể vừa nhận một lịch khác.
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Khung giờ vừa bị chiếm. Vui lòng tải lại",
                409
            );
        }

        throw error;
    }

    // Báo hết hạn sau khi giao dịch hủy tự động đã commit.
    if (!result) {
        throw new AppError(
            "Lịch đã hết hạn và được tự động hủy",
            409
        );
    }

    return result;
}