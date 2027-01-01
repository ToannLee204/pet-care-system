import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as invoiceQueryService from "./invoice-query.service.js";

// IN01 - Lấy danh sách hóa đơn dành cho ADMIN và STAFF
export async function getInvoices(req, res) {
    const result = await invoiceQueryService.getInvoices(
        req.user,
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách hóa đơn thành công.",
        data: result.data,
        pagination: result.pagination,
    });
}

// IN02 - Lấy thông tin chi tiết hóa đơn dành cho ADMIN và STAFF
export async function getInvoiceById(req, res) {
    const invoice = await invoiceQueryService.getInvoiceById(
        req.user,
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết hóa đơn thành công.",
        data: invoice,
    });
}

// IN03 - Lấy danh sách hóa đơn của khách hàng đang đăng nhập
export async function getMyInvoices(req, res) {
    const result = await invoiceQueryService.getMyInvoices(
        req.user,
        req.validated.query
    );

    // Không lưu bộ nhớ đệm đối với dữ liệu hóa đơn cá nhân
    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        message: "Lấy danh sách hóa đơn cá nhân thành công.",
        data: result.data,
        pagination: result.pagination,
    });
}

// IN04 - Lấy chi tiết hóa đơn thuộc khách hàng đang đăng nhập
export async function getMyInvoiceById(req, res) {
    const invoice = await invoiceQueryService.getMyInvoiceById(
        req.user,
        req.validated.params.id
    );

    // Không lưu bộ nhớ đệm đối với dữ liệu hóa đơn cá nhân
    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        message: "Lấy chi tiết hóa đơn cá nhân thành công.",
        data: invoice,
    });
}