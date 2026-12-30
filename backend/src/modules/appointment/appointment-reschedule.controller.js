import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as service from "./appointment-reschedule.service.js";

// Lấy danh sách giờ trống để đổi lịch hẹn.
export async function getRescheduleTimes(req, res) {
    res.set("Cache-Control", "private, no-store");

    const {
        params,
        query,
    } = req.validated;

    const data = await service.getTimes(
        req.user,
        params.id,
        query.workDate
    );

    return sendSuccess(res, {
        message: "Lấy giờ đổi lịch thành công",
        data,
    });
}

// Thay đổi ngày giờ của lịch hẹn.
export async function rescheduleAppointment(req, res) {
    res.set("Cache-Control", "private, no-store");

    const {
        params,
        body,
    } = req.validated;

    const data = await service.reschedule(
        req.user,
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Đổi lịch hẹn thành công",
        data,
    });
}