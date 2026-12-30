import { Transaction } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    parseAppointmentStart,
    buildAppointmentWindow,
    canBookOnline,
} from "./appointment.rules.js";

import {
    prepareAppointmentQuote,
} from "./appointment-quote.service.js";

import {
    loadEmployeeDay,
    getCoveringEmployeeIds,
} from "./appointment-employee.service.js";

import {
    findBusySlots,
} from "./appointment-availability.repository.js";


// Tổng số phút trong một ngày.
const DAY_MINUTES = 24 * 60;


// Phân loại khung giờ bận của thú cưng và từng nhân viên.
export function indexBusySlots(rows, petId) {
    // Lưu các khung giờ thú cưng đã có lịch.
    const petBusy = new Set();

    // Lưu danh sách khung giờ bận theo từng nhân viên.
    const employeeBusy = new Map();

    for (const row of rows) {
        // Chuyển thời điểm thành mili giây để so sánh chính xác.
        const ms = row.slotTime.getTime();

        // Kiểm tra dữ liệu khung giờ trong Database.
        if (
            !Number.isFinite(ms) ||
            ms % (SLOT_MINUTES * 60_000) !== 0
        ) {
            throw new Error(
                "Khung giờ đã giữ không hợp lệ."
            );
        }

        // Ghi nhận thời điểm thú cưng đang bận.
        if (row.petId === petId) {
            petBusy.add(ms);
        }

        // Khởi tạo danh sách giờ bận cho nhân viên.
        if (!employeeBusy.has(row.employeeId)) {
            employeeBusy.set(
                row.employeeId,
                new Set()
            );
        }

        // Thêm khung giờ đã bị chiếm của nhân viên.
        employeeBusy.get(row.employeeId).add(ms);
    }

    return {
        petBusy,
        employeeBusy,
    };
}


// Tìm nhân viên đủ giờ làm việc và rảnh toàn bộ thời lượng dịch vụ.
export function getFreeEmployeeIds(
    context,
    time
) {
    const {
        day,
        totalDuration,
        petBusy,
        employeeBusy,
    } = context;

    // Tạo danh sách khung giờ cần thiết cho lịch hẹn.
    const window = buildAppointmentWindow(
        day.workDate,
        time,
        totalDuration
    );

    // Chuyển các khung giờ cần đặt thành mili giây.
    const slots = window.slotTimes.map(
        (slot) => slot.getTime()
    );

    // Thú cưng bận bất kỳ khung nào thì không thể đặt lịch.
    if (slots.some((ms) => petBusy.has(ms))) {
        return [];
    }

    // Lấy những nhân viên có đủ thời gian làm việc liên tục.
    const ids = getCoveringEmployeeIds(
        day,
        time,
        window.requiredSlots
    );

    // Chỉ giữ những nhân viên rảnh trong toàn bộ các khung giờ.
    return ids.filter((id) => {
        const busy = employeeBusy.get(id);

        return (
            !busy ||
            slots.every((ms) => !busy.has(ms))
        );
    });
}


// Tìm toàn bộ giờ bắt đầu hợp lệ trong ngày.
export function listAvailableTimes(
    context,
    now
) {
    const {
        day,
        totalDuration,
    } = context;

    // Kiểm tra thời lượng dịch vụ trước khi duyệt các khung giờ.
    if (
        !Number.isSafeInteger(totalDuration) ||
        totalDuration <= 0 ||
        totalDuration % SLOT_MINUTES !== 0
    ) {
        throw new RangeError(
            "Tổng thời lượng không hợp lệ."
        );
    }

    // Không có nhân viên làm việc trong ngày.
    if (day.employees.length === 0) {
        return [];
    }

    const times = [];

    // Xác định giờ bắt đầu muộn nhất để lịch không vượt ngày.
    const lastStart = DAY_MINUTES - totalDuration;

    // Duyệt các mốc giờ theo từng khung 15 phút.
    for (
        let minute = 0;
        minute <= lastStart;
        minute += SLOT_MINUTES
    ) {
        // Chuyển số phút thành định dạng HH:mm.
        const hh = String(
            Math.floor(minute / 60)
        ).padStart(2, "0");

        const mm = String(
            minute % 60
        ).padStart(2, "0");

        const time = hh + ":" + mm;

        // Xác định thời điểm bắt đầu theo giờ Việt Nam.
        const start = parseAppointmentStart(
            day.workDate,
            time
        );

        // Loại bỏ giờ đã qua hoặc vượt giới hạn đặt trước.
        if (!canBookOnline(start, now)) {
            continue;
        }

        // Chỉ thêm giờ khi có ít nhất một nhân viên đủ điều kiện.
        if (
            getFreeEmployeeIds(
                context,
                time
            ).length > 0
        ) {
            times.push(time);
        }
    }

    return times;
}


// Tải dữ liệu phân ca và các khung giờ đã giữ trong cùng transaction.
export async function loadAvailabilityDay(
    {
        workDate,
        requestedEmployeeId,
        appointment,
    },
    transaction
) {
    // Lấy thông tin nhân viên và các ca làm việc trong ngày.
    const day = await loadEmployeeDay(
        {
            workDate,
            requestedEmployeeId,
        },
        transaction
    );

    // Sử dụng dữ liệu đã được kiểm tra từ chức năng báo giá.
    const {
        petId,
        totalDuration,
    } = appointment;

    // Lấy danh sách mã nhân viên cần kiểm tra trùng lịch.
    const employeeIds = day.employees.map(
        (employee) => employee.id
    );

    // Thời điểm bắt đầu ngày theo múi giờ Việt Nam.
    const from = parseAppointmentStart(
        workDate,
        "00:00"
    );

    // Thời điểm bắt đầu ngày tiếp theo.
    const to = new Date(
        from.getTime() + DAY_MINUTES * 60_000
    );

    // Không cần truy vấn khung giờ nếu không có nhân viên phù hợp.
    const rows = employeeIds.length === 0
        ? []
        : await findBusySlots(
            {
                petId,
                employeeIds,
                from,
                to,
            },
            transaction
        );

    return {
        day,
        totalDuration,

        // Phân loại giờ bận để sử dụng nhiều lần trong yêu cầu.
        ...indexBusySlots(
            rows,
            petId
        ),
    };
}


// Tìm giờ hẹn tương lai cho thú cưng đã được kiểm tra quyền truy cập.
export async function findAvailableTimes(
    user,
    input,
    reception
) {
    const {
        petId,
        serviceIds,
        workDate,
        requestedEmployeeId = null,
    } = input;

    // Đọc giá, thời lượng, ca làm việc và giờ bận nhất quán.
    const context = await sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },

        async (transaction) => {
            // Kiểm tra thú cưng, dịch vụ và tính lại báo giá.
            const {
                appointment,
            } = await prepareAppointmentQuote(
                user,
                {
                    petId,
                    serviceIds,
                },
                reception,
                transaction
            );

            // Lấy dữ liệu phân ca và khung giờ của ngày cần tìm.
            return loadAvailabilityDay(
                {
                    workDate,
                    requestedEmployeeId,
                    appointment,
                },
                transaction
            );
        }
    );

    // Kiểm tra lại phiên tiếp nhận của nhân viên.
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    return {
        workDate,

        totalDuration: context.totalDuration,

        // Chỉ trả về giờ bắt đầu hợp lệ cho người dùng.
        availableTimes: listAvailableTimes(
            context,
            new Date()
        ),
    };
}