import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as service from "./appointment-reassignment.service.js";

// ADMIN xem danh sách nhân viên có thể nhận thay.
export async function getReassignmentOptions(req, res) {
    res.set("Cache-Control", "private, no-store");

    const data = await service.getOptions(
        req.user,
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy nhân viên phù hợp thành công",
        data,
    });
}

// ADMIN điều chuyển nhân viên phụ trách lịch hẹn.
export async function reassignAppointment(req, res) {
    res.set("Cache-Control", "private, no-store");

    const {
        params,
        body,
    } = req.validated;

    const data = await service.reassign(
        req.user,
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Đổi nhân viên phụ trách thành công",
        data,
    });
}