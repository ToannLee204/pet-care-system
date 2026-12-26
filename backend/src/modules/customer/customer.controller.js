import { sendSuccess } from "../../utils/api-response.util.js";
import * as customerService from "./customer.service.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import {
    rememberPetReception
} from "../../middlewares/pet-reception.middleware.js";

//
export async function lookupCustomer(req, res) {
    res.set("Cache-Control", "no-store");

    const customer = await customerService.lookupCustomer(
        req.validated.query.phone
    );

    // Ghi nhận khách hàng vừa được nhân viên tra cứu thành công
    rememberPetReception(req, customer.id);

    return sendSuccess(res, {
        message: "Tra cứu khách hàng thành công",
        data: customer,
    });
}

// Tiếp nhận yêu cầu tạo hồ sơ khách hàng và trả về HTTP 201
export async function createCustomer(req, res) {
    res.set("Cache-Control", "no-store");

    const customer = await customerService.createCustomer(
        req.validated.body
    );

    // Ghi nhận khách hàng vừa được nhân viên tạo tại quầy
    rememberPetReception(req, customer.id);

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Tạo hồ sơ khách hàng thành công",
        data: customer,
    });
}

// Tiếp nhận yêu cầu lấy danh sách khách hàng và trả về thông tin phân trang
export async function getCustomers(req, res) {
    res.set("Cache-Control", "no-store");

    const result = await customerService.getCustomers(
        req.validated.query
    );

    return sendSuccess(res, {
        message: "Lấy danh sách khách hàng thành công",
        data: result.data,
        pagination: result.pagination,
    });
}

// Tiếp nhận yêu cầu xem chi tiết hồ sơ khách hàng theo ID
export async function getCustomerById(req, res) {
    res.set("Cache-Control", "no-store");

    const customer = await customerService.getCustomerById(
        req.validated.params.id
    );

    return sendSuccess(res, {
        message: "Lấy chi tiết khách hàng thành công",
        data: customer,
    });
}

// Tiếp nhận yêu cầu cập nhật hồ sơ khách hàng theo ID từ Admin
export async function updateCustomer(req, res) {
    res.set("Cache-Control", "no-store");

    const { params, body } = req.validated;

    const customer = await customerService.updateCustomer(
        params.id,
        body
    );

    return sendSuccess(res, {
        message: "Cập nhật hồ sơ khách hàng thành công",
        data: customer,
    });
}

// Tiếp nhận yêu cầu cập nhật hồ sơ cá nhân của khách hàng đang đăng nhập
export async function updateMyProfile(req, res) {
    res.set("Cache-Control", "no-store");

    const profile = await customerService.updateMyProfile(
        req.user.id,
        req.validated.body
    );

    return sendSuccess(res, {
        message: "Cập nhật hồ sơ cá nhân thành công",
        data: profile,
    });
}