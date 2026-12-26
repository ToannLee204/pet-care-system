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