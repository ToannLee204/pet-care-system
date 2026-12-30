import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as service from "./appointment-read.service.js";

// Lấy danh sách lịch hẹn theo vai trò người đăng nhập.
export async function getAppointments(req, res) {
    res.set("Cache-Control", "private, no-store");

    const { data, pagination } =
        await service.listAppointments(
            req.user,
            req.validated.query
        );

    return sendSuccess(res, {
        message: "Lấy danh sách lịch hẹn thành công",
        data,
        pagination,
    });
}

// Lấy chi tiết lịch hẹn, dịch vụ và lịch sử thay đổi.
export async function getAppointmentDetail(req, res) {
    res.set("Cache-Control", "private, no-store");

    const data = await service.getAppointmentById(
        req.user,
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết lịch hẹn thành công",
        data,
    });
}