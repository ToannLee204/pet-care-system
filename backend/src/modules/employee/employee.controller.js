import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import { sendSuccess } from "../../utils/api-response.util.js";

import * as employeeService from "./employee.service.js";

// Tiếp nhận yêu cầu tạo nhân viên mới
export async function createEmployee(req, res) {
    const data = await employeeService.createEmployee(
        req.validated.body
    );

    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo nhân viên thành công",
        data,
    });
}

// Tiếp nhận yêu cầu lấy danh sách nhân viên
export async function getEmployees(req, res) {
    const result = await employeeService.getEmployees(
        req.validated.query
    );

    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        message: "Lấy danh sách nhân viên thành công",
        data: result.data,
        pagination: result.pagination,
    });
}

// Tiếp nhận yêu cầu xem thông tin chi tiết nhân viên
export async function getEmployeeById(req, res) {
    const { id } = req.validated.params;

    const data = await employeeService.getEmployeeById(id);

    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        message: "Lấy thông tin chi tiết nhân viên thành công",
        data,
    });
}

// Tiếp nhận yêu cầu cập nhật hồ sơ nhân viên
export async function updateEmployee(req, res) {
    const { params, body } = req.validated;

    const data = await employeeService.updateEmployee(
        params.id,
        body
    );

    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        message: "Cập nhật hồ sơ nhân viên thành công",
        data,
    });
}

// Tiếp nhận yêu cầu thay đổi trạng thái làm việc của nhân viên
export async function changeEmployeeStatus(req, res) {
    const { params, body } = req.validated;

    const data = await employeeService.changeEmployeeStatus(
        params.id,
        body.status
    );

    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        message: "Đã xử lý trạng thái làm việc của nhân viên",
        data,
    });
}