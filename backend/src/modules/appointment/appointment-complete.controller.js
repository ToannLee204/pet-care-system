import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import * as completeService
    from "./appointment-complete.service.js";

// AP26 - Xác nhận bàn giao thú cưng cho khách hàng
// và hoàn thành lịch hẹn
export async function completeAppointment(req, res) {
    // Lấy ID lịch hẹn đã được kiểm tra
    const { id } = req.validated.params;

    // Lấy tài khoản thực hiện từ middleware xác thực
    const user = req.user;

    // Kiểm tra điều kiện và thực hiện bàn giao thú cưng
    const appointment =
        await completeService.completeAppointment(
            id,
            user
        );

    // Trả kết quả sau khi transaction đã commit thành công
    return sendSuccess(res, {
        message:
            "Bàn giao thú cưng và hoàn thành lịch hẹn thành công.",

        data: appointment,
    });
}