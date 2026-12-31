import {
    runChange,
} from "./appointment-decision.service.js";

import {
    prepareCareStart,
} from "./appointment-check-in.service.js";

import * as repo
    from "./appointment-start.repository.js";

// Bắt đầu chăm sóc thú cưng theo lịch được phân công.
export function startAppointment(user, id) {
    return runChange(async (tx) => {
        // Kiểm tra quyền, trạng thái và thời gian phục vụ.
        const plan = await prepareCareStart(
            user,
            id,
            tx
        );

        // Cập nhật trạng thái, khung giờ và lịch sử.
        return repo.saveCareStart(
            plan,
            user.id,
            tx
        );
    });
}