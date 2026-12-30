import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    sendSuccess
} from "../../utils/api-response.util.js";

import * as scheduleService
    from "./employee-schedule.service.js";

// Tiếp nhận yêu cầu phân ca làm việc cho nhân viên
export async function createEmployeeSchedule(req, res) {
    // Lấy dữ liệu đã được kiểm tra và chuẩn hóa
    const data = await scheduleService.createEmployeeSchedule(
        req.validated.body
    );

    // Không lưu dữ liệu phân ca vào bộ nhớ đệm
    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Phân ca làm việc thành công.",
        data
    });
}