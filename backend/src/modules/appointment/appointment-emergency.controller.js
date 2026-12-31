import * as service
    from "./appointment-emergency.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// Bàn giao lịch chăm sóc cho nhân viên thay thế.
export async function emergencyReassign(req, res) {
    const data = await service.emergencyReassign(
        req.user,
        req.validated.params.id,
        req.validated.body
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Bàn giao lịch chăm sóc thành công.",
        data,
    });
}