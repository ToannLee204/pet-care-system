import * as breedService from "./breed.service.js";

import { sendSuccess } from "../../utils/api-response.util.js";

// Xử lý yêu cầu lấy danh sách giống theo loại thú cưng
export async function getBreedOptions(req, res) {

    // Lấy mã loại thú cưng đã được kiểm tra và chuẩn hóa
    const { petTypeId } = req.validated.query;

    // Gọi service lấy danh sách giống
    const breeds = await breedService.getBreedOptions(
        petTypeId
    );

    // Trả về danh sách giống thú cưng
    return sendSuccess(res, {
        message: "Lấy danh sách giống thú cưng thành công",
        data: breeds
    });
}

// Xử lý yêu cầu lấy danh sách giống thú cưng dành cho Admin
export async function getBreeds(req, res) {

    // Lấy các tham số truy vấn đã được kiểm tra và chuẩn hóa
    const query = req.validated.query;

    // Gọi service lấy danh sách giống và thông tin phân trang
    const { data, pagination } = await breedService.getBreeds(
        query
    );

    // Không lưu bộ nhớ đệm đối với dữ liệu quản trị
    res.set("Cache-Control", "no-store");

    // Trả về danh sách giống thú cưng và thông tin phân trang
    return sendSuccess(res, {
        message: "Lấy danh sách giống thú cưng thành công",
        data,
        pagination
    });
}