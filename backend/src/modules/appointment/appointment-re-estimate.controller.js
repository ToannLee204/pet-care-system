import * as service
    from "./appointment-re-estimate.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// Báo giá lại theo cân nặng và loại lông thực tế.
export async function reEstimateAppointment(req, res) {
    const data = await service.reEstimateAppointment(
        req.user,
        req.validated.params.id,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Báo giá lại thành công.",
        data,
    });
}

// Xác nhận điều chỉnh giá và tiếp nhận thú cưng.
export async function confirmAdjustedCheckIn(req, res) {
    const data = await service.confirmAdjustedCheckIn(
        req.user,
        req.validated.params.id,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Điều chỉnh báo giá và tiếp nhận thú cưng thành công.",
        data,
    });
}