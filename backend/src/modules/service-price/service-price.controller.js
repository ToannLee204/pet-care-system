import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as prices from "./service-price.service.js";

// SP01 - Tạo mức giá mới
export async function createPrice(req, res) {
    const { params, body } = req.validated;

    const data = await prices.createPrice(
        params.serviceId,
        body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,

        message: "Tạo mức giá thành công",

        data,
    });
}

// SP02 - Lấy bảng giá của dịch vụ
export async function listPrices(req, res) {
    const { params, query } = req.validated;

    const result = await prices.listPrices(
        params.serviceId,
        query
    );

    return sendSuccess(res, {
        message: "Lấy bảng giá thành công",

        data: result.data,

        pagination: result.pagination,
    });
}

// SP03 - Lấy chi tiết mức giá
export async function getPrice(req, res) {
    const { id } = req.validated.params;

    const data = await prices.getPrice(id);

    return sendSuccess(res, {
        message: "Lấy mức giá thành công",

        data,
    });
}

// SP04 và SP05 - Cập nhật thông tin hoặc trạng thái mức giá
export async function updatePrice(req, res) {
    const { params, body } = req.validated;

    const data = await prices.updatePrice(
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Cập nhật mức giá thành công",

        data,
    });
}