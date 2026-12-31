import {
    Appointment,
    AppointmentDetail,
    AppointmentHistory,
    Employee,
    Invoice,
} from "../../models/index.js";

import { AppError } from "../../errors/app.error.js";

import {
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

// Tìm lịch hẹn theo phạm vi quyền của người thực hiện.
export async function findAppointmentForEstimate(
    id,
    staffUserId,
    transaction
) {
    const where = {
        id,
    };

    // Chỉ cho nhân viên báo giá lại lịch được phân công.
    if (staffUserId !== null) {
        const employee = await Employee.findOne({
            where: {
                userId: staffUserId,
                status: "ACTIVE",
            },

            attributes: ["id"],

            transaction,
        });

        if (!employee) {
            return null;
        }

        where.employeeId = employee.id;
    }

    return Appointment.findOne({
        where,

        attributes: [
            "id",
            "appointmentCode",
            "customerId",
            "petId",
            "employeeId",
            "status",
            "weight",
            "furType",
            "estimatedPrice",
            "totalPrice",
            "totalDuration",
            "startTime",
            "endTime",
            "checkedInAt",
            "startedAt",
            "arrivedAt",
        ],

        transaction,
    });
}

// Lấy các dịch vụ đã được ghi nhận trong lịch hẹn.
export function findDetailsForEstimate(
    appointmentId,
    transaction
) {
    return AppointmentDetail.findAll({
        where: {
            appointmentId,
        },

        attributes: [
            "id",
            "serviceId",
            "serviceName",
            "price",
            "duration",
            "detailType",
        ],

        order: [
            ["id", "ASC"],
        ],

        transaction,
    });
}

// Cập nhật giá, thời lượng và lưu lịch sử điều chỉnh.
export async function applyAdjustment(
    plan,
    details,
    data,
    userId,
    customerApproved,
    tx
) {
    const { row, now } = plan;

    // Không cho phép thay đổi dịch vụ sau khi đã lập hóa đơn.
    const invoice = await Invoice.findOne({
        where: {
            appointmentId: row.id,
        },
        attributes: ["id"],
        transaction: tx,
        lock: tx.LOCK.UPDATE,
    });

    if (invoice) {
        throw new AppError(
            "Lịch hẹn đã lập hóa đơn, không thể điều chỉnh.",
            409
        );
    }

    // Lưu thông tin trước khi điều chỉnh.
    const oldData = {
        weight: Number(row.weight),
        furType: row.furType,
        totalPrice: Number(row.totalPrice),
        totalDuration: row.totalDuration,
        startTime: row.startTime,
        endTime: row.endTime,

        items: details.map(detail => ({
            serviceId: detail.serviceId,
            serviceName: detail.serviceName,
            price: Number(detail.price),
            duration: detail.duration,
        })),
    };

    // Ánh xạ báo giá mới theo mã dịch vụ.
    const itemMap = new Map(
        data.items.map(item => [
            item.serviceId,
            item,
        ])
    );

    // Cập nhật từng dịch vụ nếu giá hoặc thời lượng thay đổi.
    for (const detail of details) {
        const item = itemMap.get(detail.serviceId);

        if (!item) {
            throw new AppError(
                "Không tìm thấy thông tin giá mới.",
                409
            );
        }

        if (
            Number(detail.price) !== item.newPrice ||
            Number(detail.duration) !== item.newDuration
        ) {
            await detail.update(
                {
                    price: item.newPrice,
                    duration: item.newDuration,
                },
                {
                    transaction: tx,
                }
            );
        }
    }

    // Chuẩn bị dữ liệu mới của lịch hẹn.
    // Hàm saveCheckIn sẽ lưu cùng trạng thái và thời gian.
    row.set({
        weight: data.proposed.weight,
        furType: data.proposed.furType,
        totalPrice: data.proposed.totalPrice,
        totalDuration: data.proposed.totalDuration,
    });

    // Ghi lịch sử điều chỉnh và thông tin khách đồng ý.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,
            changedBy: userId,
            action: APPOINTMENT_ACTIONS.PRICE_UPDATED,
            oldStatus: row.status,
            newStatus: row.status,

            oldData,

            newData: {
                weight: data.proposed.weight,
                furType: data.proposed.furType,
                totalPrice: data.proposed.totalPrice,
                totalDuration: data.proposed.totalDuration,
                startTime: plan.serviceStart,
                endTime: plan.serviceEnd,

                items: data.items.map(item => ({
                    serviceId: item.serviceId,
                    serviceName: item.serviceName,
                    price: item.newPrice,
                    duration: item.newDuration,
                })),

                approval: customerApproved
                    ? {
                        customerId: row.customerId,
                        recordedBy: userId,
                        recordedAt: now,
                    }
                    : null,

                quoteVersion: data.quoteVersion,
            },

            note: "Điều chỉnh thông tin thực tế và báo giá khi tiếp nhận.",
        },
        {
            transaction: tx,
        }
    );
}