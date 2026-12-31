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