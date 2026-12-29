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
    estimate,
} from "./service-estimate.service.js";

// ES01 - Tính giá và thời lượng dự kiến của dịch vụ
export async function estimateServices(req, res) {
    // Chỉ lấy phạm vi tiếp nhận khi người dùng là STAFF
    const reception =
        req.user.role === USER_ROLES.STAFF
            ? await getStaffPetReception(req)
            : null;

    // Thực hiện tính giá
    const data = await estimate(
        req.user,
        req.validated.body,
        reception
    );

    // Hạn chế lưu cache dữ liệu hồ sơ và báo giá
    res.set(
        "Cache-Control",
        "private, no-store"
    );

    return sendSuccess(res, {
        message: "Tính giá dự kiến thành công",

        data,
    });
}