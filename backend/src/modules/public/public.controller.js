import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as service from "./public.service.js";

// PU01 - Lấy danh mục dịch vụ công khai
export async function categories(req, res) {
    const result = await service.categories(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh mục thành công",

        data: result.data,

        pagination: result.pagination,
    });
}

// PU02 - Lấy danh sách dịch vụ công khai
export async function services(req, res) {
    const result = await service.services(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy dịch vụ thành công",

        data: result.data,

        pagination: result.pagination,
    });
}

// PU03 - Lấy chi tiết dịch vụ hoặc combo
export async function detail(req, res) {
    const { id } = req.validated.params;

    const data = await service.detail(id);

    return sendSuccess(res, {
        message: "Lấy chi tiết dịch vụ thành công",

        data,
    });
}

// PU04 - Lấy bảng giá công khai của dịch vụ
export async function prices(req, res) {
    const { params, query } = req.validated;

    const result = await service.prices(
        params.id,
        query
    );

    return sendSuccess(res, {
        message: "Lấy bảng giá thành công",

        data: result.data,

        pagination: result.pagination,
    });
}