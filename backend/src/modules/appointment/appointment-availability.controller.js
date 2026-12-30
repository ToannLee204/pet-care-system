import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    getStaffPetReception,
} from "../../middlewares/pet-reception.middleware.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import {
    findAvailableTimes,
} from "./appointment-availability.service.js";


// Tìm giờ trống theo thú cưng, dịch vụ và ngày khách hàng yêu cầu.
export async function getAvailableTimes(req, res) {
    // Không lưu bộ nhớ đệm đối với dữ liệu tìm giờ cá nhân.
    res.set(
        "Cache-Control",
        "private, no-store"
    );

    // Lấy phiên tiếp nhận nếu người thực hiện là nhân viên.
    const reception =
        req.user.role === USER_ROLES.STAFF
            ? await getStaffPetReception(req)
            : null;

    // Gọi Service kiểm tra dữ liệu và tìm giờ trống.
    const data = await findAvailableTimes(
        req.user,
        req.validated.body,
        reception
    );

    return sendSuccess(res, {
        message: "Tra cứu giờ trống thành công",
        data,
    });
}