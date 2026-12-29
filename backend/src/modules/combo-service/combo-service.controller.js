import {
    sendSuccess
} from "../../utils/api-response.util.js";

import * as comboService
    from "./combo-service.service.js";

// CB01 - Tiếp nhận yêu cầu thay thế thành phần combo.
export async function replaceComboComponents(
    req,
    res
) {
    const {
        params,
        body
    } = req.validated;

    const data =
        await comboService.replaceComboComponents(
            params.id,
            body.serviceIds
        );

    return sendSuccess(res, {
        message: "Cập nhật thành phần combo thành công",
        data
    });
}