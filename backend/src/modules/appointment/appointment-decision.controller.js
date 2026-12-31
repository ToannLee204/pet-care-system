import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as service from "./appointment-decision.service.js";

// ADMIN xác nhận yêu cầu đặt lịch.
export async function confirmAppointment(req, res) {
    res.set("Cache-Control", "private, no-store");

    const data = await service.confirmAppointment(
        req.user,
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Xác nhận lịch hẹn thành công",
        data,
    });
}

// ADMIN từ chối lịch hẹn và lưu lý do để khách xem.
export async function rejectAppointment(req, res) {
    res.set("Cache-Control", "private, no-store");

    const data = await service.rejectAppointment(
        req.user,
        req.validated.params.id,
        req.validated.body.reason
    );

    return sendSuccess(res, {
        message: "Từ chối lịch hẹn thành công",
        data,
    });
}

// Hủy lịch hẹn theo quyền của tài khoản đăng nhập.
export async function cancelAppointment(req, res) {
    res.set("Cache-Control", "private, no-store");

    const data = await service.cancelAppointment(
        req.user,
        req.validated.params.id,
        req.validated.body?.reason
    );

    return sendSuccess(res, {
        message: "Hủy lịch hẹn thành công",
        data,
    });
}

// ADMIN hoặc nhân viên phụ trách đánh dấu khách không đến.
export async function markNoShow(req, res) {
    res.set("Cache-Control", "private, no-store");

    const data = await service.markNoShow(
        req.user,

        req.validated.params.id,

        req.validated.body?.note
    );

    return sendSuccess(res, {
        message: "Đã đánh dấu khách vắng mặt",

        data,
    });
}

// Xác nhận khách hàng đã đến cửa hàng.
export async function markArrival(req, res) {
    const data = await service.markArrival(
        req.user,
        req.validated.params.id
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Xác nhận khách hàng đã đến thành công.",
        data,
    });
}