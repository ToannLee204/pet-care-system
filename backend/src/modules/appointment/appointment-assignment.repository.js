import { QueryTypes } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    APPOINTMENT_STATUSES,
    OPEN_APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";


// Các trạng thái được tính vào khối lượng công việc trong ngày.
const workloadStatuses = [
    ...OPEN_APPOINTMENT_STATUSES,

    APPOINTMENT_STATUSES.COMPLETED,
];


// Tổng hợp thời lượng và số lịch hẹn của từng nhân viên trong ngày.
export async function findDailyWorkloads(
    employeeIds,
    from,
    to,
    transaction
) {
    // Không truy vấn khi không có nhân viên cần xét.
    if (employeeIds.length === 0) {
        return [];
    }

    return sequelize.query(
        `
        SELECT
            employee_id AS employeeId,
            SUM(total_duration) AS totalMinutes,
            COUNT(*) AS appointmentCount
        FROM appointments
        WHERE employee_id IN (:employeeIds)
          AND start_time >= :from
          AND start_time < :to
          AND status IN (:statuses)
        GROUP BY employee_id
        `,
        {
            // Truyền tham số tách biệt với câu SQL.
            replacements: {
                employeeIds,
                from,
                to,
                statuses: workloadStatuses,
            },

            type: QueryTypes.SELECT,

            transaction,
        }
    );
}