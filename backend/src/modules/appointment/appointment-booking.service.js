import { randomBytes } from "node:crypto";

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
    APPOINTMENT_STATUSES as STATUS,
    APPOINTMENT_ACTIONS,
    BOOKING_SOURCES as SOURCE,
} from "../../constants/appointment.constant.js";

import {
    buildAppointmentWindow,
    canBookOnline,
    getPendingExpiry,
} from "./appointment.rules.js";

import {
    bookingBodySchema,
    walkInBodySchema,
} from "./appointment-booking.validation.js";

import {
    prepareAppointmentQuote,
} from "./appointment-quote.service.js";

import {
    selectAppointmentEmployee,
} from "./appointment-assignment.service.js";

import { SLOT_MINUTES } from "../../constants/service-price.constant.js";

import {
    buildImmediateWindow,
    isCurrentWalkInSlot,
} from "./appointment-walk-in.rules.js";

import * as repo from "./appointment-booking.repository.js";


// Sinh mã lịch hẹn gồm 27 ký tự.
function createCode() {
    return (
        "PC-" +
        randomBytes(12)
            .toString("hex")
            .toUpperCase()
    );
}

// Xác định phạm vi khách hàng theo tài khoản và nguồn đặt lịch.
async function customerScope(
    user,
    source,
    reception
) {
    // Khách hàng chỉ được đặt lịch online cho hồ sơ của mình.
    if (
        source === SOURCE.ONLINE &&
        user.role === USER_ROLES.CUSTOMER
    ) {
        return {
            userId: user.id,
        };
    }

    // Xử lý đặt lịch tại quầy hoặc qua điện thoại.
    if (
        source === SOURCE.WALK_IN ||
        source === SOURCE.PHONE
    ) {
        // Admin được quản lý các hồ sơ khách hàng hợp lệ.
        if (user.role === USER_ROLES.ADMIN) {
            return {};
        }

        // Nhân viên chỉ được đặt cho khách đang tiếp nhận.
        if (
            user.role === USER_ROLES.STAFF &&
            reception?.customerId
        ) {
            await reception.assertActive();

            return {
                id: reception.customerId,
            };
        }
    }

    throw new AppError(
        "Không có quyền đặt lịch theo kênh này.",
        403
    );
}

// Kiểm tra thời gian đặt lịch sau khi chờ khóa dữ liệu.
function checkTime(
    startTime,
    now
) {
    if (!canBookOnline(startTime, now)) {
        throw new AppError(
            "Giờ hẹn đã qua hoặc vượt giới hạn đặt trước.",
            409
        );
    }
}

// Thực hiện toàn bộ quá trình tạo lịch trong một transaction.
async function book(
    user,
    input,
    source,
    reception,
    tx
) {
    const {
        petId,
        serviceIds,
        workDate,
        time,
        requestedEmployeeId = null,
        customerNote,
    } = input;

    // 1. Xác định phạm vi khách hàng được phép đặt lịch.
    const scope = await customerScope(
        user,
        source,
        reception
    );

    // 2. Khóa hồ sơ thú cưng và kiểm tra quyền sở hữu.
    const petLocked = await repo.lockBookingPet(
        petId,
        scope,
        tx
    );

    if (!petLocked) {
        throw new AppError(
            "Không tìm thấy thú cưng.",
            404
        );
    }

    // 3. Khóa danh mục, dịch vụ, combo và bảng giá.
    const servicesLocked =
        await repo.lockBookingServices(
            serviceIds,
            tx
        );

    if (!servicesLocked) {
        throw new AppError(
            "Dịch vụ đã thay đổi. Vui lòng chọn lại.",
            409
        );
    }

    // 4. Tính lại báo giá và chuẩn bị chi tiết lịch hẹn.
    const {
        appointment,
        details,
    } = await prepareAppointmentQuote(
        user,

        {
            petId,
            serviceIds,
        },

        reception,

        tx
    );

        // 5. Xác định khoảng giữ chỗ và thời gian phục vụ.
    const immediate =
        source === SOURCE.WALK_IN &&
        input.immediate === true;

    let plan;

    // Khách đến cửa hàng và muốn được phục vụ ngay.
    if (immediate) {
        plan = buildImmediateWindow(
            new Date(),
            appointment.totalDuration
        );

        if (!plan) {
            throw new AppError(
                "Không đủ thời gian phục vụ trong ngày.",
                409
            );
        }
    } else {
        // Đặt lịch online, qua điện thoại hoặc đặt trước tại quầy.
        const [hour, minute] = time
            .split(":")
            .map(Number);

        // Kiểm tra thời lượng dịch vụ có vượt ngày làm việc.
        if (
            hour * 60 +
            minute +
            appointment.totalDuration > 1440
        ) {
            throw new AppError(
                "Không đủ thời gian phục vụ trong ngày.",
                409
            );
        }

        // Tạo các khung giờ cho lịch có thời gian bắt đầu cụ thể.
        plan = {
            workDate,

            time,

            ...buildAppointmentWindow(
                workDate,
                time,
                appointment.totalDuration
            ),
        };

        // Lịch đặt trước phải nằm trong thời gian được phép.
        checkTime(
            plan.startTime,
            new Date()
        );
    }

    // 6. Chuẩn bị dữ liệu kiểm tra nhân viên và khung giờ.
    const selection = {
        workDate: plan.workDate,

        time: plan.time,

        requestedEmployeeId,

        // Chỉ sử dụng thời lượng đã làm tròn khi xét giờ trống.
        appointment: {
            ...appointment,

            totalDuration:
                plan.slotTimes.length * SLOT_MINUTES,
        },
    };

    // 7. Lựa chọn nhân viên đủ thời gian thực hiện dịch vụ.
    const employeeId =
        await selectAppointmentEmployee(
            selection,
            tx
        );

    if (employeeId === null) {
        throw new AppError(
            "Không còn nhân viên phù hợp tại giờ đã chọn.",
            409
        );
    }

    // 8. Khóa nhân viên, mẫu ca và lịch phân công.
    const locked =
        await repo.lockBookingEmployee(
            employeeId,
            plan.workDate,
            tx
        );

    // 9. Kiểm tra lại nhân viên và giờ trống sau khi khóa.
    if (
        !locked ||

        (
            await selectAppointmentEmployee(
                selection,
                tx
            )
        ) !== employeeId
    ) {
        throw new AppError(
            "Phân công vừa thay đổi. Vui lòng thử lại.",
            409
        );
    }

    // 10. Lấy thời điểm hiện tại sau khi hoàn thành việc khóa.
    const now = new Date();

    if (immediate) {
        // Tính lại thời điểm phục vụ sau khi chờ transaction.
        const current = buildImmediateWindow(
            now,
            appointment.totalDuration
        );

        // Nếu khung giờ đã thay đổi thì không sử dụng kết quả cũ.
        if (
            !current ||

            current.slotTimes[0].getTime() !==
                plan.slotTimes[0].getTime() ||

            current.slotTimes.length !==
                plan.slotTimes.length
        ) {
            throw new AppError(
                "Khung giờ vừa thay đổi. Vui lòng thử lại.",
                409
            );
        }

        plan = current;
    } else {
        // Kiểm tra lại lịch đặt trước sau khi chờ khóa.
        checkTime(
            plan.startTime,
            now
        );
    }

    // 11. Lấy thời gian phục vụ thực tế và các khung cần giữ.
    const {
        startTime,
        endTime,
        slotTimes,
    } = plan;

    // 12. Xác định trạng thái ban đầu của lịch hẹn.
    const online = source === SOURCE.ONLINE;

    const status = online
        ? STATUS.PENDING
        : STATUS.CONFIRMED;

    // Lịch online có thời hạn chờ xác nhận.
    const expiredAt = online
        ? getPendingExpiry(
            startTime,
            now
        )
        : null;

    // 13. Chuẩn bị dữ liệu ghi vào bảng appointments.
    const data = {
        ...appointment,

        appointmentCode: createCode(),

        employeeId,

        requestedEmployeeId,

        bookingSource: source,

        startTime,

        endTime,

        customerNote: customerNote || null,

        status,

        expiredAt,

        confirmedAt: online
            ? null
            : now,

        // Khách sử dụng dịch vụ ngay tại quầy đã có mặt.
        arrivedAt:
            source === BOOKING_SOURCES.WALK_IN && immediate
                ? now
                : null,

        createdAt: now,
    };

    // 14. Chuẩn bị dữ liệu ghi lịch sử tạo lịch hẹn.
    const history = {
        changedBy: user.id,

        action: APPOINTMENT_ACTIONS.CREATED,

        oldStatus: null,

        newStatus: status,

        oldData: null,

        newData: {
            appointmentCode: data.appointmentCode,

            bookingSource: source,

            employeeId,

            requestedEmployeeId,

            startTime: startTime.toISOString(),

            endTime: endTime.toISOString(),

            totalPrice: data.totalPrice,

            totalDuration: data.totalDuration,

            serviceIds: details.map(
                (item) => item.serviceId
            ),
        },
    };

    // 15. Ghi đồng thời dữ liệu vào bốn bảng.
    const id = await repo.saveBooking(
        data,
        details,
        slotTimes,
        history,
        tx
    );

    // 16. Kiểm tra lại phiên tiếp nhận trước khi commit.
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    // 17. Kiểm tra thời gian lần cuối trước khi commit.
    const finish = new Date();

    if (immediate) {
        // Không chốt lịch nếu đã chuyển sang khung giờ tiếp theo.
        if (
            !isCurrentWalkInSlot(
                slotTimes[0],
                finish
            )
        ) {
            throw new AppError(
                "Đã sang khung giờ tiếp theo. Vui lòng thử lại.",
                409
            );
        }
    } else {
        // Kiểm tra giờ của các lịch đặt trước.
        checkTime(
            startTime,
            finish
        );
    }

    // Không cho phép tạo lịch đã hết hạn giữ chỗ.
    if (
        expiredAt &&
        finish >= expiredAt
    ) {
        throw new AppError(
            "Đã hết thời gian giữ chỗ.",
            409
        );
    }

    // 18. Chỉ trả những thông tin cần thiết của lịch vừa tạo.
    return {
        id,

        appointmentCode: data.appointmentCode,

        status,

        employeeId,

        requestedEmployeeId,

        startTime,

        endTime,

        expiredAt,

        totalPrice: data.totalPrice,

        totalDuration: data.totalDuration,
    };
}

// Tạo lịch hẹn và tự động hoàn tác khi xảy ra lỗi.
export async function createAppointment(
    user,
    body,
    source,
    reception = null
) {
    // Chỉ kênh tại quầy mới cho phép yêu cầu phục vụ ngay.
    const schema = source === SOURCE.WALK_IN
        ? walkInBodySchema
        : bookingBodySchema;

    // Kiểm tra dữ liệu đầu vào trước khi mở transaction.
    const parsed = await schema.safeParseAsync(
        body
    );

    if (!parsed.success) {
        const errors = parsed.error.issues.map(
            (issue) => ({
                field: [
                    "body",
                    ...issue.path,
                ].join("."),

                message: issue.message,
            })
        );

        throw new AppError(
            "Dữ liệu đặt lịch không hợp lệ.",
            422,
            errors
        );
    }

    try {
        // Sequelize tự commit nếu thành công.
        // Nếu có lỗi, Sequelize tự rollback.
        return await sequelize.transaction(
            {
                isolationLevel:
                    Transaction.ISOLATION_LEVELS.READ_COMMITTED,
            },

            async (tx) => {
                return book(
                    user,
                    parsed.data,
                    source,
                    reception,
                    tx
                );
            }
        );
    } catch (error) {
        // Lấy mã lỗi gốc từ MySQL hoặc MariaDB.
        const errno =
            error.original?.errno ??
            error.parent?.errno;

        // Xử lý lỗi vi phạm ràng buộc UNIQUE.
        if (
            error instanceof UniqueConstraintError ||
            errno === 1062
        ) {
            throw new AppError(
                "Dữ liệu đặt lịch bị trùng. Vui lòng kiểm tra lại giờ.",
                409
            );
        }

        // Xử lý deadlock hoặc hết thời gian chờ khóa.
        if (
            errno === 1213 ||
            errno === 1205
        ) {
            throw new AppError(
                "Lịch đang được cập nhật. Vui lòng thử lại.",
                409
            );
        }

        // Giữ nguyên những lỗi nghiệp vụ và lỗi khác.
        throw error;
    }
}