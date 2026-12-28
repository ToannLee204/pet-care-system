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

// Trả danh sách dịch vụ và thông tin phân trang.
export async function getServices(req, res) {
    const {
        data,
        pagination
    } = await service.getServices(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách dịch vụ thành công",
        data,
        pagination
    });
}

// Trả thông tin chi tiết một dịch vụ hoặc combo.
export async function getServiceById(req, res) {
    const data = await service.getServiceById(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu cập nhật thông tin dịch vụ.
export async function updateService(
    req,
    res
) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.updateService(
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Cập nhật dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu thay đổi trạng thái dịch vụ.
export async function changeServiceStatus(
    req,
    res
) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.changeServiceStatus(
        params.id,
        body.status
    );

    return sendSuccess(res, {
        message: "Cập nhật trạng thái dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu xóa mềm dịch vụ.
export async function deleteService(
    req,
    res
) {
    const data = await service.deleteService(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Xóa dịch vụ thành công",
        data
    });
}