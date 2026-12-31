import * as service
    from "./appointment-ready.service.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

// Xác nhận hoàn thành chăm sóc và lập hóa đơn.
export async function readyForPickup(req, res) {
    const data = await service.readyForPickup(
        req.user,
        req.validated.params.id
    );

    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        message: "Hoàn thành chăm sóc và lập hóa đơn thành công.",
        data,
    });
}