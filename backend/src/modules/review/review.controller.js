import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import { sendSuccess } from "../../utils/api-response.util.js";

import * as reviewService from "./review.service.js";

// RV01 - Tiếp nhận yêu cầu gửi đánh giá của khách hàng
export async function createReview(req, res) {
    // Lấy mã tài khoản từ middleware xác thực
    const userId = req.user.id;

    // Lấy dữ liệu đã được kiểm tra và chuẩn hóa
    const { appointmentId } = req.validated.params;
    const { rating, comment } = req.validated.body;

    // Thực hiện nghiệp vụ tạo đánh giá
    const review = await reviewService.createReview(
        userId,
        appointmentId,
        {
            rating,
            comment,
        }
    );

    // Không cho phép lưu bộ nhớ đệm dữ liệu cá nhân
    res.set("Cache-Control", "private, no-store");

    // Trả kết quả tạo đánh giá thành công
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Gửi đánh giá thành công",
        data: review,
    });
}