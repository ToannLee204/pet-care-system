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

// Tiếp nhận yêu cầu xem danh sách phân ca của Admin
export async function getEmployeeSchedules(req, res) {
    // Lấy danh sách phân ca theo bộ lọc đã được kiểm tra
    const result = await scheduleService.getEmployeeSchedules(
        req.validated.query
    );

    // Không lưu dữ liệu quản trị vào bộ nhớ đệm
    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,

        message: "Lấy danh sách phân ca thành công.",

        ...result
    });
}

// Tiếp nhận yêu cầu xem lịch làm việc cá nhân
export async function getMySchedules(req, res) {
    // Lấy ID tài khoản từ middleware xác thực
    const result = await scheduleService.getMySchedules(
        req.user.id,
        req.validated.query
    );

    // Không lưu lịch làm việc cá nhân vào bộ nhớ đệm
    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,

        message: "Lấy lịch làm việc cá nhân thành công.",

        ...result
    });
}

// Tiếp nhận yêu cầu nghỉ ca, bật lại hoặc thay đổi ca làm việc
export async function patchEmployeeSchedule(req, res) {
    const {
        params,
        body
    } = req.validated;

    // Gọi Service xử lý cập nhật phân ca
    const data = await scheduleService.patchEmployeeSchedule(
        params.id,
        body
    );

    // Không lưu dữ liệu phân ca vào bộ nhớ đệm
    res.set("Cache-Control", "private, no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,

        message: "Cập nhật phân ca thành công.",

        data
    });
}