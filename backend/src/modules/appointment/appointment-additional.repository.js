import { Op } from "sequelize";

import {
    AppointmentDetail,
    AppointmentHistory,
    ComboService,
    Invoice,
} from "../../models/index.js";

import {
    APPOINTMENT_DETAIL_TYPES,
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

import {
    syncReservedSlots,
} from "./appointment-check-in.repository.js";

// Lấy toàn bộ dịch vụ hiện có trong lịch hẹn.
export function findExistingDetails(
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

// Lấy các dịch vụ thành phần của những combo đã đặt.
export function findExistingComponents(
    serviceIds,
    transaction
) {
    return ComboService.findAll({
        where: {
            comboId: {
                [Op.in]: serviceIds,
            },
        },

        attributes: [
            "comboId",
            "serviceId",
        ],

        order: [
            ["comboId", "ASC"],
            ["serviceId", "ASC"],
        ],

        transaction,
    });
}

// Kiểm tra lịch hẹn đã lập hóa đơn hay chưa.
export function findAppointmentInvoice(
    appointmentId,
    transaction
) {
    return Invoice.findOne({
        where: {
            appointmentId,
        },

        attributes: [
            "id",
            "status",
        ],

        transaction,
    });
}

// Lưu dịch vụ phát sinh và cập nhật thông tin lịch hẹn.
export async function saveAdditionalServices(
    plan,
    userId,
    tx
) {
    const {
        row,
        data,
        availability,
    } = plan;

    // Ghi nhận thời điểm nhân viên xác nhận khách đã đồng ý.
    const approvedAt = new Date(
        Math.floor(Date.now() / 1000) * 1000
    );

    // Lưu dữ liệu trước khi bổ sung dịch vụ.
    const oldData = {
        totalPrice: Number(row.totalPrice),
        totalDuration: row.totalDuration,
        startTime: row.startTime,
        endTime: row.endTime,
    };

    // Chuẩn bị danh sách dịch vụ phát sinh.
    const added = data.additional.items.map(item => ({
        appointmentId: row.id,

        serviceId: item.serviceId,

        serviceName: item.serviceName,

        price: Number(item.price),

        duration: Number(item.duration),

        detailType: APPOINTMENT_DETAIL_TYPES.ADDITIONAL,

        addedBy: userId,

        customerApprovedAt: approvedAt,
    }));

    // Thêm chi tiết dịch vụ phát sinh.
    await AppointmentDetail.bulkCreate(
        added,
        {
            transaction: tx,
            validate: true,
        }
    );

    // Đồng bộ khung giờ sau khi bổ sung dịch vụ.
    await syncReservedSlots(
        row,
        availability.slotTimes,
        tx
    );

    // Chuẩn bị thông tin tổng tiền và thời lượng mới.
    const changes = {
        totalPrice: data.proposed.totalPrice,
        totalDuration: data.proposed.totalDuration,
        startTime: availability.serviceStart,
        endTime: availability.serviceEnd,
    };

    // Cập nhật lịch hẹn, giữ nguyên trạng thái và giá dự kiến.
    await row.update(
        changes,
        {
            transaction: tx,
        }
    );

    // Ghi lịch sử bổ sung dịch vụ.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,

            changedBy: userId,

            action: APPOINTMENT_ACTIONS.SERVICE_ADDED,

            oldStatus: row.status,

            newStatus: row.status,

            oldData,

            newData: {
                ...changes,
                items: data.additional.items,
                customerApprovedAt: approvedAt,
                quoteVersion: data.quoteVersion,
            },

            note: "Khách hàng đồng ý bổ sung dịch vụ.",
        },
        {
            transaction: tx,
        }
    );

    return {
        appointmentId: row.id,
        status: row.status,

        ...changes,

        additional: data.additional,
        customerApprovedAt: approvedAt,
    };
}