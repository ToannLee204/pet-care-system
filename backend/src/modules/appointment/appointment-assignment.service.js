import {
    parseAppointmentStart,
} from "./appointment.rules.js";

import {
    loadAvailabilityDay,
    getFreeEmployeeIds,
} from "./appointment-availability.service.js";

import {
    findDailyWorkloads,
} from "./appointment-assignment.repository.js";


// Chọn nhân viên có khối lượng công việc thấp nhất trong ngày.
export function pickLeastLoadedEmployee(
    employeeIds,
    rows
) {
    // Lưu thông tin khối lượng công việc theo Employee.id.
    const workloads = new Map();

    for (const row of rows) {
        // MySQL có thể trả SUM và COUNT dưới dạng chuỗi.
        const id = Number(row.employeeId);

        const minutes = Number(row.totalMinutes);

        const count = Number(row.appointmentCount);

        // Kiểm tra tính hợp lệ của dữ liệu tổng hợp.
        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            !Number.isSafeInteger(minutes) ||
            minutes <= 0 ||
            !Number.isSafeInteger(count) ||
            count <= 0
        ) {
            throw new Error(
                "Dữ liệu tổng hợp lịch hẹn không hợp lệ."
            );
        }

        workloads.set(
            id,
            {
                minutes,
                count,
            }
        );
    }

    // Lưu nhân viên phù hợp nhất hiện tại.
    let best = null;

    // Chỉ xét những nhân viên đã đủ điều kiện nhận lịch.
    for (const id of employeeIds) {
        // Người chưa có lịch sẽ không xuất hiện trong kết quả GROUP BY.
        const {
            minutes,
            count,
        } = workloads.get(id) ?? {
            minutes: 0,
            count: 0,
        };

        // Ưu tiên tổng thời lượng thấp nhất.
        // Nếu bằng nhau, ưu tiên số lịch ít nhất.
        // Nếu tiếp tục bằng nhau, ưu tiên Employee.id nhỏ nhất.
        if (
            best === null ||

            minutes < best.minutes ||

            (
                minutes === best.minutes &&
                count < best.count
            ) ||

            (
                minutes === best.minutes &&
                count === best.count &&
                id < best.id
            )
        ) {
            best = {
                id,
                minutes,
                count,
            };
        }
    }

    // Không có nhân viên phù hợp thì trả về null.
    return best?.id ?? null;
}


// Lựa chọn nhân viên thực hiện lịch hẹn trong transaction hiện tại.
export async function selectAppointmentEmployee(
    {
        appointment,
        workDate,
        time,
        requestedEmployeeId = null,
    },
    transaction
) {
    // Kiểm tra lại phân ca và các khung giờ đã được giữ.
    const context = await loadAvailabilityDay(
        {
            appointment,
            workDate,
            requestedEmployeeId,
        },
        transaction
    );

    // Tìm nhân viên đủ giờ làm và không bị trùng lịch.
    const ids = getFreeEmployeeIds(
        context,
        time
    );

    // Nếu khách hàng chỉ định nhân viên thì giữ đúng lựa chọn.
    if (requestedEmployeeId !== null) {
        return ids.includes(requestedEmployeeId)
            ? requestedEmployeeId
            : null;
    }

    // Không còn nhân viên đủ điều kiện.
    if (ids.length === 0) {
        return null;
    }

    // Chỉ có một nhân viên phù hợp.
    if (ids.length === 1) {
        return ids[0];
    }

    // Xác định thời điểm bắt đầu ngày theo giờ Việt Nam.
    const from = parseAppointmentStart(
        workDate,
        "00:00"
    );

    // Xác định thời điểm bắt đầu ngày tiếp theo.
    const to = new Date(
        from.getTime() + 24 * 60 * 60 * 1000
    );

    // Tổng hợp khối lượng công việc của những người còn trống.
    const rows = await findDailyWorkloads(
        ids,
        from,
        to,
        transaction
    );

    // Chọn nhân viên phù hợp nhất theo quy tắc phân công.
    return pickLeastLoadedEmployee(
        ids,
        rows
    );
}