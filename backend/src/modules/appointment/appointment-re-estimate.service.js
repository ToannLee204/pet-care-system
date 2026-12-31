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

// Báo giá lại dựa trên thông tin thực tế của thú cưng.
export async function reEstimateAppointment(user, id, body) {
    // Kiểm tra vai trò người thực hiện.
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

    // Đọc dữ liệu nhất quán trong cùng một giao dịch.
    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        async (transaction) => {
            // Lấy lịch hẹn theo đúng phạm vi quyền.
            const row = await repo.findAppointmentForEstimate(
                id,
                staffUserId,
                transaction
            );

            validateEstimateAppointment(row);

            // Lấy các dịch vụ hiện có.
            const details = await repo.findDetailsForEstimate(
                row.id,
                transaction
            );

            // Tính giá theo thông tin thực tế.
            const quote = await estimateActualServices(
                row,
                details,
                body,
                transaction
            );

            // Tính chênh lệch giá và thời lượng.
            const oldPrice = Number(row.totalPrice);
            const newPrice = Number(quote.totalPrice);

            const oldDuration = Number(row.totalDuration);
            const newDuration = Number(quote.totalDuration);

            const priceDifference = newPrice - oldPrice;

            const durationDifference =
                newDuration - oldDuration;

            // Dự kiến giờ kết thúc nếu bắt đầu đúng giờ hẹn.
            const estimatedEndTime = new Date(
                row.startTime.getTime() +
                newDuration * 60000
            );

            return {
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

                requiresApproval:
                    priceDifference !== 0 ||
                    durationDifference !== 0,

                requiresAvailabilityCheck:
                    durationDifference > 0,

                items: buildEstimateItems(
                    details,
                    quote.items
                ),
            };
        }
    );
}