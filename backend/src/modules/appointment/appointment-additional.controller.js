import * as service
    from "./appointment-additional.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// Báo giá dịch vụ phát sinh trong quá trình chăm sóc.
export async function estimateAdditionalAppointmentServices(
    req,
    res
) {
    const data =
        await service.estimateAdditionalAppointmentServices(
            req.user,
            req.validated.params.id,
            req.validated.body
        );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Báo giá dịch vụ phát sinh thành công.",
        data,
    });
}

// Xác nhận bổ sung dịch vụ sau khi khách hàng đồng ý.
export async function confirmAdditionalServices(req, res) {
    const data = await service.confirmAdditionalServices(
        req.user,
        req.validated.params.id,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Bổ sung dịch vụ thành công.",
        data,
    });
}