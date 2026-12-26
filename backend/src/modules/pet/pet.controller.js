import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import { sendSuccess } from "../../utils/api-response.util.js";

import * as petService from "./pet.service.js";

import {
    getStaffPetReception
} from "../../middlewares/pet-reception.middleware.js";

// Xử lý yêu cầu thêm thú cưng của khách hàng đang đăng nhập
export async function createMyPet(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã tài khoản từ thông tin xác thực
    const userId = req.user.id;

    // Lấy dữ liệu hồ sơ thú cưng đã được kiểm tra
    const data = req.validated.body;

    // Gọi service tạo hồ sơ thú cưng
    const pet = await petService.createMyPet(
        userId,
        data
    );

    // Trả về thông tin thú cưng vừa được tạo
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Thêm thú cưng thành công",
        data: pet
    });
}

// Xử lý yêu cầu xem danh sách thú cưng của khách hàng đang đăng nhập
export async function getMyPets(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã tài khoản từ thông tin xác thực
    const userId = req.user.id;

    // Gọi service lấy danh sách thú cưng của khách hàng
    const pets = await petService.getMyPets(
        userId
    );

    // Trả về danh sách thú cưng
    return sendSuccess(res, {
        message: "Lấy danh sách thú cưng thành công",
        data: pets
    });
}

// Xử lý yêu cầu lấy danh sách thú cưng toàn hệ thống dành cho Admin
export async function getPets(req, res) {

    // Ngăn lưu bộ nhớ đệm do kết quả chứa thông tin khách hàng
    res.set("Cache-Control", "no-store");

    // Lấy các tham số truy vấn đã được kiểm tra và chuẩn hóa
    const query = req.validated.query;

    // Gọi service lấy danh sách thú cưng và thông tin phân trang
    const { data, pagination } = await petService.getPets(
        query
    );

    // Trả về danh sách thú cưng và thông tin phân trang
    return sendSuccess(res, {
        message: "Lấy danh sách thú cưng thành công",
        data,
        pagination
    });
}

// Xử lý yêu cầu xem chi tiết hồ sơ thú cưng
export async function getPetById(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã thú cưng đã được kiểm tra và chuẩn hóa
    const { id } = req.validated.params;

    // Gọi service xử lý quyền truy cập và lấy thông tin thú cưng
    const pet = await petService.getPetById(
        req.user,
        id
    );

    // Trả về thông tin chi tiết hồ sơ thú cưng
    return sendSuccess(res, {
        message: "Lấy chi tiết thú cưng thành công",
        data: pet
    });
}

// Xử lý yêu cầu xem danh sách thú cưng của khách hàng đang tiếp nhận
export async function getCustomerPets(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã khách hàng đã được kiểm tra
    const { customerId } = req.validated.params;

    // Gọi service lấy danh sách thú cưng của khách hàng
    const pets = await petService.getCustomerPets(
        customerId
    );

    // Trả về danh sách thú cưng
    return sendSuccess(res, {
        message: "Lấy danh sách thú cưng của khách hàng thành công",
        data: pets
    });
}

// Xử lý yêu cầu thêm thú cưng cho khách hàng tại quầy hoặc qua điện thoại
export async function createCustomerPet(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã khách hàng và thông tin thú cưng đã được kiểm tra
    const { params, body } = req.validated;

    // Gọi service tạo hồ sơ thú cưng
    const pet = await petService.createCustomerPet(
        params.customerId,
        body
    );

    // Trả về thông tin thú cưng vừa tạo
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Thêm thú cưng cho khách hàng thành công",
        data: pet
    });
}

// Xử lý yêu cầu cập nhật hồ sơ thú cưng của Admin hoặc chủ sở hữu
export async function updatePet(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã thú cưng và thông tin cập nhật đã được kiểm tra
    const { params, body } = req.validated;

    // Gọi service kiểm tra quyền sở hữu và cập nhật hồ sơ
    const pet = await petService.updatePet(
        req.user,
        params.id,
        body
    );

    // Trả về thông tin thú cưng sau khi cập nhật
    return sendSuccess(res, {
        message: "Cập nhật hồ sơ thú cưng thành công",
        data: pet
    });
}

// Xử lý yêu cầu cập nhật thông tin thú cưng khi nhân viên tiếp nhận
export async function updatePetReception(req, res) {

    // Ngăn lưu bộ nhớ đệm đối với dữ liệu cá nhân
    res.set("Cache-Control", "no-store");

    // Lấy mã thú cưng và thông tin tiếp nhận đã được kiểm tra
    const { params, body } = req.validated;

    // Xác định khách hàng đang được nhân viên tiếp nhận
    const reception = getStaffPetReception(req);

    // Gọi service cập nhật thông tin theo quyền của nhân viên
    const pet = await petService.updatePet(
        req.user,
        params.id,
        body,
        reception
    );

    // Trả về kết quả cập nhật thông tin tiếp nhận
    return sendSuccess(res, {
        message: "Cập nhật thông tin tiếp nhận thành công",
        data: pet
    });
}