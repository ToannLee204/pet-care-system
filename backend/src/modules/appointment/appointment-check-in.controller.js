import * as service from "./appointment-check-in.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// Tiếp nhận thú cưng tại cửa hàng.
export async function checkInAppointment(req, res) {
    const data = await service.checkInAppointment(
        req.user,
        req.validated.params.id,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Tiếp nhận thú cưng thành công.",
        data,
    });
}