import * as service from "./care-record.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// CR01 - Thêm nhật ký chăm sóc thú cưng.
export async function createCareRecord(req, res) {
    const data = await service.createCareRecord(
        req.user,
        req.validated.params.id,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        statusCode: 201,
        message: "Thêm nhật ký chăm sóc thành công.",
        data,
    });
}

// CR02 - Chỉnh sửa nhật ký chăm sóc thú cưng.
export async function updateCareRecord(req, res) {
    const data = await service.updateCareRecord(
        req.user,
        req.validated.params.id,
        req.validated.params.recordId,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Cập nhật nhật ký chăm sóc thành công.",
        data,
    });
}

// CR03 - Xem nhật ký chăm sóc theo lịch hẹn.
export async function getAppointmentCareRecords(req, res) {
    const result = await service.getAppointmentCareRecords(
        req.user,
        req.validated.params.id,
        req.validated.query
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Lấy nhật ký chăm sóc thành công.",
        data: result.data,
        pagination: result.pagination,
    });
}

// CR04 - Xem lịch sử chăm sóc theo thú cưng.
export async function getPetCareHistory(req, res) {
    const result = await service.getPetCareHistory(
        req.user,
        req.validated.params.id,
        req.validated.query
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Lấy lịch sử chăm sóc thành công.",
        data: result.data,
        pagination: result.pagination,
    });
}