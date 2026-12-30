import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    sendSuccess
} from "../../utils/api-response.util.js";

import * as shiftService from "./shift.service.js";

// Tiếp nhận yêu cầu tạo mới ca làm việc
export async function createShift(req, res) {
    // Lấy dữ liệu đã được kiểm tra và chuẩn hóa
    const data = await shiftService.createShift(
        req.validated.body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo ca làm việc thành công.",
        data
    });
}

// Tiếp nhận yêu cầu lấy danh sách ca làm việc
export async function getShifts(req, res) {
    const {
        data,
        pagination
    } = await shiftService.getShifts(
        req.validated.query
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy danh sách ca làm việc thành công.",
        data,
        pagination
    });
}

// Tiếp nhận yêu cầu xem chi tiết ca làm việc
export async function getShiftById(req, res) {
    const data = await shiftService.getShiftById(
        req.validated.params.id
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy chi tiết ca làm việc thành công.",
        data
    });
}

// Tiếp nhận yêu cầu cập nhật thông tin ca làm việc
export async function updateShift(req, res) {
    const {
        params,
        body
    } = req.validated;

    // Gọi Service cập nhật thông tin ca
    const data = await shiftService.updateShift(
        params.id,
        body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Cập nhật ca làm việc thành công.",
        data
    });
}

// Tiếp nhận yêu cầu thay đổi trạng thái ca làm việc
export async function changeShiftStatus(req, res) {
    const {
        params,
        body
    } = req.validated;

    // Gọi Service bật hoặc ngừng hoạt động ca mẫu
    const data = await shiftService.changeShiftStatus(
        params.id,
        body.status
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Cập nhật trạng thái ca làm việc thành công.",
        data
    });
}