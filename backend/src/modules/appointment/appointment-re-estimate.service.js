import { Transaction } from "sequelize";

import { sequelize } from "../../models/index.js";

import { AppError } from "../../errors/app.error.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    estimateActualServices,
} from "../service/service-estimate.service.js";

import { createHash } from "node:crypto";

import {
    prepareCheckIn,
} from "./appointment-check-in.service.js";

import {
    saveCheckIn,
} from "./appointment-check-in.repository.js";

import * as repo
    from "./appointment-re-estimate.repository.js";

// Kiểm tra điều kiện báo giá lại lịch hẹn.
function validateEstimateAppointment(row) {
    if (!row) {
        throw new AppError(
            "Không tìm thấy lịch hẹn.",
            404
        );
    }

    if (
        row.status !== APPOINTMENT_STATUSES.CONFIRMED ||
        row.checkedInAt !== null ||
        row.startedAt !== null
    ) {
        throw new AppError(
            "Lịch hẹn không đủ điều kiện báo giá lại.",
            409
        );
    }
}

// Tổng hợp thông tin chênh lệch từng dịch vụ.
function buildEstimateItems(details, quoteItems) {
    const itemMap = new Map(
        quoteItems.map(item => [
            Number(item.serviceId),
            item,
        ])
    );

    return details.map(detail => {
        const item = itemMap.get(detail.serviceId);

        if (!item) {
            throw new AppError(
                "Không tìm thấy giá phù hợp cho dịch vụ.",
                409
            );
        }

        const oldPrice = Number(detail.price);
        const newPrice = Number(item.price);

        const oldDuration = Number(detail.duration);
        const newDuration = Number(item.duration);

        return {
            serviceId: detail.serviceId,
            serviceName: detail.serviceName,

            oldPrice,
            newPrice,
            priceDifference: newPrice - oldPrice,

            oldDuration,
            newDuration,
            durationDifference: newDuration - oldDuration,
        };
    });
}

// Tạo mã phiên bản để phát hiện báo giá hoặc lịch hẹn đã thay đổi.
function quoteVersion(row, data) {
    return createHash("sha256")
        .update(
            JSON.stringify([
                row.id,
                row.customerId,
                row.petId,
                row.employeeId,
                row.startTime,
                row.endTime,
                row.arrivedAt,
                data.original,
                data.proposed,
                data.items,
            ])
        )
        .digest("hex");
}

// Đọc và tính báo giá trong giao dịch do bên gọi cung cấp.
async function readQuote(user, id, body, transaction) {
    // Kiểm tra quyền thực hiện.
    if (
        !user?.id ||
        ![USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user.role)
    ) {
        throw new AppError(
            "Bạn không có quyền báo giá lại.",
            403
        );
    }

    const staffUserId = user.role === USER_ROLES.STAFF
        ? user.id
        : null;

    // Lấy lịch hẹn đúng phạm vi quyền.
    const row = await repo.findAppointmentForEstimate(
        id,
        staffUserId,
        transaction
    );

    validateEstimateAppointment(row);

    // Lấy chi tiết dịch vụ hiện tại.
    const details = await repo.findDetailsForEstimate(
        row.id,
        transaction
    );

    // Tính lại giá bằng dữ liệu thực tế.
    const quote = await estimateActualServices(
        row,
        details,
        body,
        transaction
    );

    const oldPrice = Number(row.totalPrice);
    const newPrice = Number(quote.totalPrice);

    const oldDuration = Number(row.totalDuration);
    const newDuration = Number(quote.totalDuration);

    const priceDifference = newPrice - oldPrice;

    const durationDifference =
        newDuration - oldDuration;

    const estimatedEndTime = new Date(
        row.startTime.getTime() +
        newDuration * 60000
    );

    // Tổng hợp thay đổi của từng dịch vụ.
    const items = buildEstimateItems(
        details,
        quote.items
    );

    // Kiểm tra cả từng dòng để tránh bỏ sót thay đổi bù trừ.
    const requiresApproval = items.some(item =>
        item.priceDifference !== 0 ||
        item.durationDifference !== 0
    ) || priceDifference !== 0 || durationDifference !== 0;

    const data = {
        appointmentId: row.id,
        appointmentCode: row.appointmentCode,
        petId: row.petId,

        original: {
            weight: Number(row.weight),
            furType: row.furType,
            totalPrice: oldPrice,
            totalDuration: oldDuration,
            endTime: row.endTime,
        },

        proposed: {
            weight: body.weight,
            furType: body.furType,
            totalPrice: newPrice,
            totalDuration: newDuration,
            estimatedEndTime,
        },

        priceDifference,
        durationDifference,
        requiresApproval,

        requiresAvailabilityCheck:
            durationDifference > 0,

        items,
    };

    // Gắn phiên bản báo giá để sử dụng khi xác nhận.
    data.quoteVersion = quoteVersion(row, data);

    return {
        row,
        details,
        data,
    };
}

// AP19 - Báo giá lại, không thay đổi dữ liệu.
export async function reEstimateAppointment(user, id, body) {
    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        async (transaction) => {
            const { data } = await readQuote(
                user,
                id,
                body,
                transaction
            );

            return data;
        }
    );
}

// Xác nhận điều chỉnh báo giá và tiếp nhận trong cùng giao dịch.
async function confirmInTransaction(user, id, body, tx) {
    // Tính lại báo giá từ dữ liệu hiện tại của hệ thống.
    const { data, details } = await readQuote(
        user,
        id,
        body,
        tx
    );

    // Ngăn xác nhận báo giá đã thay đổi.
    if (data.quoteVersion !== body.quoteVersion) {
        throw new AppError(
            "Báo giá đã thay đổi. Vui lòng báo giá lại.",
            409
        );
    }

    // Chuyển sang API check-in thông thường nếu không có thay đổi.
    if (
        data.original.weight === body.weight &&
        data.original.furType === body.furType
    ) {
        throw new AppError(
            "Thông tin không thay đổi. Vui lòng sử dụng check-in thông thường.",
            409
        );
    }

    // Yêu cầu xác nhận khi giá hoặc thời lượng thay đổi.
    if (
        data.requiresApproval &&
        body.customerApproved !== true
    ) {
        throw new AppError(
            "Cần khách hàng đồng ý với báo giá mới.",
            422
        );
    }

    // Kiểm tra lại nhân viên, ca làm việc và khung giờ mới.
    const plan = await prepareCheckIn(
        user,
        id,
        tx,
        data.proposed.totalDuration
    );

    // Cập nhật chi tiết dịch vụ và ghi lịch sử điều chỉnh.
    await repo.applyAdjustment(
        plan,
        details,
        data,
        user.id,
        body.customerApproved,
        tx
    );

    // Đồng bộ khung giờ và chuyển trạng thái CHECKED_IN.
    const result = await saveCheckIn(
        plan,
        user.id,
        tx
    );

    return {
        ...result,

        weight: data.proposed.weight,
        furType: data.proposed.furType,

        estimatedPrice: Number(plan.row.estimatedPrice),

        totalPrice: data.proposed.totalPrice,
        totalDuration: data.proposed.totalDuration,

        priceDifference: data.priceDifference,
        durationDifference: data.durationDifference,

        items: data.items,
    };
}

// AP20 - Thực hiện giao dịch xác nhận và tiếp nhận.
export async function confirmAdjustedCheckIn(user, id, body) {
    try {
        return await sequelize.transaction(
            {
                isolationLevel:
                    Transaction.ISOLATION_LEVELS.SERIALIZABLE,
            },
            async (tx) => {
                return confirmInTransaction(
                    user,
                    id,
                    body,
                    tx
                );
            }
        );
    } catch (error) {
        // Xử lý tranh chấp khóa hoặc trùng khung giờ.
        const code = error.original?.code ??
            error.parent?.code;

        if (
            error.name === "SequelizeUniqueConstraintError" ||
            code === "ER_LOCK_DEADLOCK" ||
            code === "ER_LOCK_WAIT_TIMEOUT"
        ) {
            throw new AppError(
                "Dữ liệu vừa thay đổi. Vui lòng kiểm tra và thử lại.",
                409
            );
        }

        throw error;
    }
}