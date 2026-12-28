import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    sendSuccess
} from "../../utils/api-response.util.js";

import * as service from "./service.service.js";

// Tiếp nhận dữ liệu đã chuẩn hóa và trả dịch vụ vừa tạo.
export async function createService(req, res) {
    const data = await service.createService(
        req.validated.body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo dịch vụ thành công",
        data
    });
}