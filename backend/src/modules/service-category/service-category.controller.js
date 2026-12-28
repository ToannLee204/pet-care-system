import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    sendSuccess
} from "../../utils/api-response.util.js";

import * as service from "./service-category.service.js";

// Tiếp nhận yêu cầu tạo danh mục dịch vụ.
export async function createServiceCategory(req, res) {
    const data = await service.createServiceCategory(
        req.validated.body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo danh mục dịch vụ thành công",
        data
    });
}

// Lấy danh sách danh mục và thông tin phân trang.
export async function getServiceCategories(req, res) {
    const {
        data,
        pagination
    } = await service.getServiceCategories(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách danh mục dịch vụ thành công",
        data,
        pagination
    });
}

// Lấy thông tin chi tiết của một danh mục.
export async function getServiceCategoryById(req, res) {
    const data = await service.getServiceCategoryById(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết danh mục dịch vụ thành công",
        data
    });
}

// Tiếp nhận yêu cầu cập nhật danh mục dịch vụ.
export async function updateServiceCategory(req, res) {
    const {
        params,
        body
    } = req.validated;

    const data = await service.updateServiceCategory(
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Cập nhật danh mục dịch vụ thành công",
        data
    });
}