import { createHash } from "node:crypto";

import { AppError } from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    ACTIVE_CARE_STATUSES,
} from "../../constants/care.constant.js";

import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    createScheduleRules,
} from "../employee-schedule/employee-schedule.rules.js";

import {
    estimateAdditionalServices,
} from "../service/service-estimate.service.js";

import {
    runChange,
} from "./appointment-decision.service.js";

import {
    lockCheckInContext,
    findCheckInConflict,
} from "./appointment-check-in.repository.js";

import { Transaction } from "sequelize";

import { sequelize } from "../../models/index.js";

import * as repo
    from "./appointment-additional.repository.js";

// Tái sử dụng quy tắc kiểm tra ca làm việc.
const rules = createScheduleRules(SLOT_MINUTES);

const slotMs = SLOT_MINUTES * 60000;

// Kiểm tra dịch vụ phát sinh có trùng với dịch vụ đã đặt hay không.
function checkDuplicateServices(
    details,
    components,
    newItems
) {
    // Thu thập mã dịch vụ và combo đã tồn tại.
    const existingIds = new Set(
        details.map(detail => Number(detail.serviceId))
    );

    // Bổ sung các dịch vụ thành phần của combo đã đặt.
    for (const component of components) {
        existingIds.add(
            Number(component.serviceId)
        );
    }

    // Kiểm tra từng dịch vụ phát sinh.
    for (const item of newItems) {
        const serviceId = Number(item.serviceId);

        // Chặn dịch vụ đã đặt hoặc đã thuộc combo cũ.
        if (existingIds.has(serviceId)) {
            throw new AppError(
                `Dịch vụ "${item.serviceName}" đã có trong lịch hẹn.`,
                409
            );
        }

        // Chặn dữ liệu combo không đầy đủ.
        if (
            item.serviceType === "COMBO" &&
            (
                !Array.isArray(item.componentIds) ||
                item.componentIds.length < 2
            )
        ) {
            throw new AppError(
                "Thông tin thành phần combo không hợp lệ.",
                409
            );
        }

        // Kiểm tra các thành phần của combo mới.
        for (const componentId of item.componentIds ?? []) {
            if (existingIds.has(Number(componentId))) {
                throw new AppError(
                    `Combo "${item.serviceName}" bị trùng dịch vụ đã chọn.`,
                    409
                );
            }
        }

        // Ghi nhận dịch vụ vừa kiểm tra.
        existingIds.add(serviceId);

        for (const componentId of item.componentIds ?? []) {
            existingIds.add(Number(componentId));
        }
    }
}

// Kiểm tra khả năng phục vụ sau khi thêm dịch vụ phát sinh.
async function checkAdditionalAvailability(
    context,
    newDuration,
    transaction
) {
    const {
        row,
        schedules,
        workDate,
    } = context;

    // Lấy thời gian hiện tại chính xác đến giây.
    const now = new Date(
        Math.floor(Date.now() / 1000) * 1000
    );

    // Xác định ngày hiện tại theo giờ Việt Nam.
    const today = new Date(
        now.getTime() + 7 * 3600000
    ).toISOString().slice(0, 10);

    if (today !== workDate) {
        throw new AppError(
            "Chỉ được bổ sung dịch vụ trong ngày chăm sóc.",
            409
        );
    }

    let start;

    // Đã bắt đầu chăm sóc thì giữ nguyên giờ bắt đầu thực tế.
    if (row.status === APPOINTMENT_STATUSES.IN_PROGRESS) {
        if (!row.startedAt) {
            throw new AppError(
                "Thiếu thời điểm bắt đầu chăm sóc.",
                409
            );
        }

        start = row.startedAt.getTime();

        // Chưa xử lý kéo dài lịch đã quá giờ dự kiến.
        if (now.getTime() > row.endTime.getTime()) {
            throw new AppError(
                "Lịch đã quá giờ dự kiến, cần kiểm tra lại thời gian phục vụ.",
                409
            );
        }
    } else {
        // Đã tiếp nhận nhưng chưa bắt đầu chăm sóc.
        start = Math.max(
            row.startTime.getTime(),
            now.getTime()
        );
    }

    // Tính giờ kết thúc sau khi bổ sung dịch vụ.
    const end = start + newDuration * 60000;

    // Chỉ kiểm tra các khung giờ còn lại khi đang chăm sóc.
    // Tránh yêu cầu nhân viên mới phải có ca ở thời gian đã qua.
    const remainingStart =
        row.status === APPOINTMENT_STATUSES.IN_PROGRESS
            ? Math.max(start, now.getTime())
            : start;

    const first =
        Math.floor(remainingStart / slotMs) * slotMs;

    const count = Math.ceil(
        (end - first) / slotMs
    );

    // Chuyển đầu khung sang giờ Việt Nam.
    const localStart = new Date(
        first + 7 * 3600000
    ).toISOString().slice(11, 16);

    // Kiểm tra nhân viên còn đủ thời gian làm việc.
    const covered = rules.coversWorkingTime({
        employeeId: row.employeeId,
        workDate,
        schedules,
        startTime: localStart,
        requiredSlots: count,
        allowAdjacent: true,
    });

    const slotTimes = [];

    // Tạo danh sách khung giờ mới nếu đủ ca làm việc.
    if (covered) {
        for (let time = first; time < end; time += slotMs) {
            slotTimes.push(new Date(time));
        }
    }

    // Kiểm tra lịch hẹn khác của nhân viên hoặc thú cưng.
    const conflict = covered
        ? await findCheckInConflict(
            row,
            slotTimes,
            transaction
        )
        : null;

    let reason = null;

    if (!covered) {
        reason = "Nhân viên không còn đủ thời gian làm việc.";
    } else if (conflict) {
        reason = "Khung giờ bổ sung trùng với lịch hẹn khác.";
    }

    return {
        canAdd: covered && !conflict,
        reason,
        serviceStart: new Date(start),
        serviceEnd: new Date(end),
        slotTimes,
        requiredSlots: count,
    };
}

// Tạo phiên bản báo giá để đối chiếu khi khách xác nhận.
function buildAdditionalQuoteVersion(row, details, quote) {
    return createHash("sha256")
        .update(
            JSON.stringify([
                row.id,
                row.customerId,
                row.petId,
                row.employeeId,
                row.status,
                row.startTime,
                row.endTime,
                row.weight,
                row.furType,
                row.totalPrice,
                row.totalDuration,

                details.map(detail => [
                    detail.id,
                    detail.serviceId,
                    detail.price,
                    detail.duration,
                ]),

                quote.items,
                quote.totalPrice,
                quote.totalDuration,
            ])
        )
        .digest("hex");
}

// Chuẩn bị báo giá và kiểm tra điều kiện bổ sung dịch vụ.
export async function prepareAdditionalServices(
    user,
    id,
    body,
    transaction
) {
    // Kiểm tra vai trò người thực hiện.
    if (
        !user?.id ||
        ![USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user.role)
    ) {
        throw new AppError(
            "Bạn không có quyền bổ sung dịch vụ.",
            403
        );
    }

    const staffUserId = user.role === USER_ROLES.STAFF
        ? user.id
        : null;

    // Lấy lịch hẹn và dữ liệu liên quan theo phạm vi quyền.
    const context = await lockCheckInContext(
        id,
        staffUserId,
        transaction
    );

    if (!context) {
        throw new AppError(
            "Không tìm thấy lịch hẹn phù hợp.",
            404
        );
    }

    const {
        row,
        pet,
        employee,
        workDate,
    } = context;

    // Chỉ được bổ sung trong lúc tiếp nhận hoặc chăm sóc.
    if (
        !ACTIVE_CARE_STATUSES.includes(row.status) ||
        !row.checkedInAt
    ) {
        throw new AppError(
            "Lịch hẹn không cho phép bổ sung dịch vụ.",
            409
        );
    }

    // Kiểm tra hồ sơ thú cưng.
    if (!pet || pet.customerId !== row.customerId) {
        throw new AppError(
            "Hồ sơ thú cưng không hợp lệ.",
            409
        );
    }

    // Kiểm tra nhân viên phụ trách.
    if (
        employee?.status !== "ACTIVE" ||
        employee.hireDate > workDate
    ) {
        throw new AppError(
            "Nhân viên không đủ điều kiện thực hiện dịch vụ.",
            409
        );
    }

    // Không cho bổ sung sau khi lập hóa đơn.
    const invoice = await repo.findAppointmentInvoice(
        row.id,
        transaction
    );

    if (invoice) {
        throw new AppError(
            "Lịch hẹn đã lập hóa đơn.",
            409
        );
    }

    // Lấy toàn bộ dịch vụ hiện tại.
    const details = await repo.findExistingDetails(
        row.id,
        transaction
    );

    if (!details.length) {
        throw new AppError(
            "Lịch hẹn không có dịch vụ ban đầu.",
            409
        );
    }

    // Lấy thành phần của các combo đang có trong lịch.
    const existingIds = details.map(
        detail => detail.serviceId
    );

    const components = await repo.findExistingComponents(
        existingIds,
        transaction
    );

    // Báo giá riêng các dịch vụ mới.
    const quote = await estimateAdditionalServices(
        row,
        body.serviceIds,
        transaction
    );

    // Kiểm tra trùng dịch vụ đã đặt.
    checkDuplicateServices(
        details,
        components,
        quote.items
    );

    // Tính tổng giá trị sau khi bổ sung.
    const currentPrice = Number(row.totalPrice);
    const currentDuration = Number(row.totalDuration);

    const additionalPrice = Number(quote.totalPrice);
    const additionalDuration = Number(quote.totalDuration);

    const newPrice = currentPrice + additionalPrice;

    const newDuration =
        currentDuration + additionalDuration;

    // Kiểm tra giới hạn lưu trữ tiền.
    if (
        !Number.isSafeInteger(newPrice) ||
        newPrice < 0 ||
        newPrice > 999999999999
    ) {
        throw new AppError(
            "Tổng tiền vượt quá giới hạn cho phép.",
            409
        );
    }

    // Kiểm tra giới hạn thời lượng dịch vụ.
    if (
        !Number.isSafeInteger(newDuration) ||
        newDuration <= 0 ||
        newDuration > 4294967295 ||
        newDuration % SLOT_MINUTES !== 0
    ) {
        throw new AppError(
            "Tổng thời lượng dịch vụ không hợp lệ.",
            409
        );
    }

    // Kiểm tra khả năng phục vụ sau khi bổ sung.
    const availability = await checkAdditionalAvailability(
        context,
        newDuration,
        transaction
    );

    // Chuẩn bị dữ liệu trả về cho người thực hiện.
    const data = {
        appointmentId: row.id,
        appointmentCode: row.appointmentCode,
        status: row.status,

        current: {
            totalPrice: currentPrice,
            totalDuration: currentDuration,
            endTime: row.endTime,
        },

        additional: {
            items: quote.items,
            totalPrice: additionalPrice,
            totalDuration: additionalDuration,
        },

        proposed: {
            totalPrice: newPrice,
            totalDuration: newDuration,
            startTime: availability.serviceStart,
            endTime: availability.serviceEnd,
            requiredSlots: availability.requiredSlots,
        },

        canAdd: availability.canAdd,

        reason: availability.reason,

        requiresApproval: true,

        quoteVersion: buildAdditionalQuoteVersion(
            row,
            details,
            quote
        ),
    };

    return {
        row,
        details,
        availability,
        data,
    };
}

// AP22 - Báo giá dịch vụ phát sinh và kiểm tra giờ trống.
export function estimateAdditionalAppointmentServices(
    user,
    id,
    body
) {
    return runChange(async (transaction) => {
        const { data } = await prepareAdditionalServices(
            user,
            id,
            body,
            transaction
        );

        return data;
    });
}

// AP23 - Xác nhận bổ sung dịch vụ phát sinh.
export async function confirmAdditionalServices(
    user,
    id,
    body
) {
    // Kiểm tra sự đồng ý của khách hàng.
    if (body.customerApproved !== true) {
        throw new AppError(
            "Cần khách hàng đồng ý bổ sung dịch vụ.",
            422
        );
    }

    try {
        return await sequelize.transaction(
            {
                isolationLevel:
                    Transaction.ISOLATION_LEVELS.SERIALIZABLE,
            },
            async (tx) => {
                // Kiểm tra lại quyền, dịch vụ, giá và khung giờ.
                const plan = await prepareAdditionalServices(
                    user,
                    id,
                    body,
                    tx
                );

                const { data } = plan;

                // Kiểm tra khả năng bổ sung tại thời điểm xác nhận.
                if (!data.canAdd) {
                    throw new AppError(
                        data.reason,
                        409
                    );
                }

                // Ngăn xác nhận khi báo giá đã thay đổi.
                if (data.quoteVersion !== body.quoteVersion) {
                    throw new AppError(
                        "Báo giá đã thay đổi. Vui lòng báo giá lại.",
                        409
                    );
                }

                // Lưu dịch vụ phát sinh và cập nhật lịch hẹn.
                return repo.saveAdditionalServices(
                    plan,
                    user.id,
                    tx
                );
            }
        );
    } catch (error) {
        // Xử lý tranh chấp dữ liệu giữa các giao dịch.
        const code = error.original?.code ??
            error.parent?.code;

        if (
            error.name === "SequelizeUniqueConstraintError" ||
            code === "ER_LOCK_DEADLOCK" ||
            code === "ER_LOCK_WAIT_TIMEOUT"
        ) {
            throw new AppError(
                "Dữ liệu vừa thay đổi. Vui lòng báo giá lại.",
                409
            );
        }

        throw error;
    }
}