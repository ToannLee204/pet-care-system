import * as breedService from "./breed.service.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";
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

// Xử lý yêu cầu thêm mới giống thú cưng
export async function createBreed(req, res) {

    // Lấy thông tin giống đã được kiểm tra
    const data = req.validated.body;

    // Gọi service tạo giống thú cưng
    const breed = await breedService.createBreed(data);

    // Trả về thông tin giống vừa tạo
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Thêm giống thú cưng thành công",
        data: breed
    });
}

// Xử lý yêu cầu cập nhật thông tin giống thú cưng
export async function updateBreed(req, res) {

    // Lấy mã giống và dữ liệu cập nhật đã được kiểm tra
    const { params, body } = req.validated;

    // Gọi service cập nhật thông tin giống
    const breed = await breedService.updateBreed(
        params.id,
        body
    );

    // Trả về thông tin giống sau khi cập nhật
    return sendSuccess(res, {
        message: "Cập nhật giống thú cưng thành công",
        data: breed
    });
}

// Xử lý yêu cầu thay đổi trạng thái hoạt động của giống thú cưng
export async function changeBreedStatus(req, res) {

    // Lấy mã giống và trạng thái mới
    const { params, body } = req.validated;

    // Gọi service thay đổi trạng thái giống
    const breed = await breedService.changeBreedStatus(
        params.id,
        body.status
    );

    // Trả về thông tin giống sau khi thay đổi trạng thái
    return sendSuccess(res, {
        message: "Cập nhật trạng thái giống thú cưng thành công",
        data: breed
    });
}