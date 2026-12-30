import { AppError } from "../../errors/app.error.js";

import {
    APPOINTMENT_DETAIL_TYPES,
} from "../../constants/appointment.constant.js";

import {
    estimateSchema,
} from "../service/service-estimate.validation.js";

import {
    estimateInTransaction,
} from "../service/service-estimate.service.js";


// Chuẩn bị dữ liệu cần lưu tại thời điểm đặt lịch.
export function buildAppointmentSnapshot(
    userId,
    { customerId, quote }
) {
    const {
        pet,
        items,
        totalPrice,
        totalDuration,
        requiredSlots,
    } = quote;

    // Chuyển các dịch vụ được chọn thành chi tiết lịch hẹn.
    const details = items.map((item) => ({
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        price: item.price,
        duration: item.duration,
        detailType: APPOINTMENT_DETAIL_TYPES.ORIGINAL,
        addedBy: userId,
    }));

    return {
        // Thông tin ban đầu của lịch hẹn.
        appointment: {
            customerId,
            petId: pet.id,
            createdBy: userId,

            // Lưu đặc điểm thú cưng tại thời điểm đặt lịch.
            weight: pet.weight,
            furType: pet.furType,

            // Khi tạo lịch chưa có dịch vụ phát sinh.
            estimatedPrice: totalPrice,
            totalPrice,
            totalDuration,
        },

        // Danh sách dịch vụ ban đầu.
        details,

        // Số khung giờ cần thiết để thực hiện dịch vụ.
        requiredSlots,
    };
}


// Kiểm tra lựa chọn và tính lại báo giá trong transaction hiện tại.
export async function prepareAppointmentQuote(
    user,
    selection,
    reception,
    transaction
) {
    // Tái sử dụng validation của chức năng báo giá ES01.
    const parsed = await estimateSchema.safeParseAsync({
        query: {},
        body: selection,
    });

    // Từ chối dữ liệu không hợp lệ trước khi truy vấn Database.
    if (!parsed.success) {
        const errors = parsed.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
        }));

        throw new AppError(
            "Dữ liệu báo giá không hợp lệ.",
            422,
            errors
        );
    }

    // Kiểm tra thú cưng, quyền truy cập, dịch vụ và tính lại giá.
    const result = await estimateInTransaction(
        user,
        parsed.data.body,
        reception,
        transaction
    );

    // Chuẩn bị dữ liệu phục vụ việc tạo lịch hẹn.
    return buildAppointmentSnapshot(
        user.id,
        result
    );
}