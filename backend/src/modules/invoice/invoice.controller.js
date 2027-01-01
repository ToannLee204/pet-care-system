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