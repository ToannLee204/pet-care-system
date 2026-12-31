import {
    AppointmentHistory,
} from "../../models/index.js";

import {
    APPOINTMENT_STATUSES,
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

import {
    syncReservedSlots,
} from "./appointment-check-in.repository.js";

// Cập nhật lịch hẹn khi nhân viên bắt đầu chăm sóc.
export async function saveCareStart(plan, userId, tx) {
    const {
        row,
        now,
        serviceStart,
        serviceEnd,
        slotTimes,
    } = plan;

    // Lưu dữ liệu trước khi bắt đầu chăm sóc.
    const oldStatus = row.status;

    const oldData = {
        startTime: row.startTime,
        endTime: row.endTime,
        startedAt: row.startedAt,
    };

    // Đồng bộ khung giờ nếu nhân viên bắt đầu muộn.
    await syncReservedSlots(
        row,
        slotTimes,
        tx
    );

    // Chuẩn bị dữ liệu thực hiện dịch vụ.
    const newData = {
        startTime: serviceStart,
        endTime: serviceEnd,
        startedAt: now,
    };

    // Chuyển trạng thái sang đang chăm sóc.
    row.set({
        ...newData,
        status: APPOINTMENT_STATUSES.IN_PROGRESS,
    });

    await row.save({
        transaction: tx,
    });

    // Ghi lịch sử bắt đầu chăm sóc.
    await AppointmentHistory.create(
        {
            appointmentId: row.id,
            changedBy: userId,
            action: APPOINTMENT_ACTIONS.STATUS_CHANGED,
            oldStatus,
            newStatus: row.status,
            oldData,
            newData,
            note: "Nhân viên bắt đầu chăm sóc thú cưng.",
        },
        {
            transaction: tx,
        }
    );

    return {
        id: row.id,
        appointmentCode: row.appointmentCode,
        employeeId: row.employeeId,
        petId: row.petId,
        status: row.status,
        checkedInAt: row.checkedInAt,
        startedAt: row.startedAt,
        startTime: row.startTime,
        endTime: row.endTime,
        totalDuration: row.totalDuration,
        totalPrice: Number(row.totalPrice),
    };
}