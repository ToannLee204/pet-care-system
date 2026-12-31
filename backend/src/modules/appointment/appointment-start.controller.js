import * as service
    from "./appointment-start.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// Ghi nhận nhân viên bắt đầu chăm sóc thú cưng.
export async function startAppointment(req, res) {
    const data = await service.startAppointment(
        req.user,
        req.validated.params.id
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Bắt đầu chăm sóc thú cưng thành công.",
        data,
    });
}