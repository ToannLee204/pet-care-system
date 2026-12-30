// Danh sách trạng thái lịch hẹn đang chiếm thời gian của nhân viên
const BUSY_STATUSES = new Set([
    "PENDING",
    "CONFIRMED",
    "CHECKED_IN",
    "IN_PROGRESS"
]);

// Danh sách trạng thái lịch hẹn đã giải phóng thời gian của nhân viên
const RELEASED_STATUSES = new Set([
    "READY_FOR_PICKUP",
    "COMPLETED",
    "CANCELLED",
    "REJECTED",
    "NO_SHOW"
]);

// Kiểm tra định dạng và tính hợp lệ của ngày làm việc
function checkWorkDate(value) {
    if (
        typeof value !== "string" ||
        !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)
    ) {
        throw new RangeError(
            "Ngày làm việc phải có dạng YYYY-MM-DD."
        );
    }

    const date = new Date(value + "T00:00:00Z");

    if (
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new RangeError(
            "Ngày làm việc không tồn tại."
        );
    }
}

// Kiểm tra ID hợp lệ theo kiểu INT UNSIGNED của MySQL
function checkId(value) {
    if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > 4294967295
    ) {
        throw new RangeError(
            "ID phải là số nguyên dương hợp lệ."
        );
    }
}

// Khởi tạo bộ quy tắc phân ca theo thời lượng mỗi khung giờ
export function createScheduleRules(slotMinutes) {
    if (
        !Number.isInteger(slotMinutes) ||
        slotMinutes <= 0 ||
        60 % slotMinutes !== 0
    ) {
        throw new RangeError(
            "Số phút trong một giờ phải chia hết cho độ dài khung."
        );
    }

    // Chuyển giờ HH:mm hoặc HH:mm:ss thành tổng số phút
    function toMinutes(time) {
        if (
            typeof time !== "string" ||
            !/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(time)
        ) {
            return NaN;
        }

        const hours = Number(time.slice(0, 2));
        const minutes = Number(time.slice(3, 5));

        const totalMinutes = hours * 60 + minutes;

        return totalMinutes % slotMinutes === 0
            ? totalMinutes
            : NaN;
    }

    // Kiểm tra tính hợp lệ của từng mốc giờ làm việc
    function isValidShiftTime(time) {
        return Number.isFinite(toMinutes(time));
    }

    // Kiểm tra giờ bắt đầu và kết thúc ca làm việc
    function isValidShiftRange(shift) {
        return (
            toMinutes(shift?.startTime) <
            toMinutes(shift?.endTime)
        );
    }

    // Lấy khoảng thời gian làm việc của ca dưới dạng số phút
    function readRange(shift) {
        if (!isValidShiftRange(shift)) {
            throw new RangeError(
                "Thiếu ca mẫu hoặc giờ làm việc không hợp lệ."
            );
        }

        return {
            start: toMinutes(shift.startTime),
            end: toMinutes(shift.endTime)
        };
    }

    // Kiểm tra thông tin ca mẫu được liên kết với lịch phân ca
    function assignedShift(row) {
        checkId(row.shiftId);

        if (row.shift?.id !== row.shiftId) {
            throw new RangeError(
                "Phân công thiếu ca mẫu hoặc liên kết sai ca."
            );
        }

        return row.shift;
    }

    // Lấy danh sách ca của một nhân viên trong cùng ngày làm việc
    function schedulesForDay(rows, employeeId, workDate) {
        checkId(employeeId);
        checkWorkDate(workDate);

        const result = [];

        for (const row of rows) {
            checkId(row.employeeId);
            checkWorkDate(row.workDate);

            // Bỏ qua ca của nhân viên khác hoặc ngày khác
            if (
                row.employeeId !== employeeId ||
                row.workDate !== workDate
            ) {
                continue;
            }

            checkId(row.id);
            checkId(row.shiftId);

            // Kiểm tra trạng thái phân ca
            if (
                row.status !== "WORKING" &&
                row.status !== "OFF"
            ) {
                throw new RangeError(
                    "Trạng thái phân ca không hợp lệ."
                );
            }

            result.push(row);
        }

        return result;
    }

    // Kiểm tra điều kiện phân ca mới, bật lại hoặc thay đổi ca làm việc.
    function assignmentIssue(
        {
            employee,
            shift,
            workDate,
            schedules,
            currentId = null,
        },
        nowMs = Date.now()
    ) {
        // Kiểm tra nhân viên tồn tại và chưa bị xóa mềm
        if (!employee || employee.deletedAt != null) {
            return "EMPLOYEE_NOT_FOUND";
        }

        // Kiểm tra ca mẫu tồn tại và chưa bị xóa mềm
        if (!shift || shift.deletedAt != null) {
            return "SHIFT_NOT_FOUND";
        }

        // Kiểm tra trạng thái làm việc của nhân viên
        if (employee.status !== "ACTIVE") {
            return "EMPLOYEE_INACTIVE";
        }

        // Kiểm tra trạng thái hoạt động của ca mẫu
        if (shift.status !== "ACTIVE") {
            return "SHIFT_INACTIVE";
        }

        // Kiểm tra thời gian của ca mẫu
        if (!isValidShiftRange(shift)) {
            return "INVALID_SHIFT_TIME";
        }

        // Kiểm tra ngày làm việc và ngày vào làm của nhân viên.
        checkWorkDate(workDate);
        checkWorkDate(employee.hireDate);

        // Không cho phép phân ca trước ngày nhân viên bắt đầu làm việc.
        if (workDate < employee.hireDate) {
            return "BEFORE_HIRE_DATE";
        }

        // Kiểm tra tính hợp lệ của thời điểm hiện tại.
        if (!Number.isFinite(nowMs)) {
            throw new RangeError("Thời điểm kiểm tra không hợp lệ.");
        }

        // Xác định thời điểm bắt đầu ca theo múi giờ Việt Nam.
        const shiftStart = absoluteRange(workDate, shift).start;

        // Không cho phép phân công ca đã bắt đầu hoặc đã kết thúc.
        if (shiftStart <= nowMs) {
            return "SHIFT_ALREADY_STARTED";
        }

        checkId(shift.id);

        const next = readRange(shift);

        const rows = schedulesForDay(
            schedules,
            employee.id,
            workDate
        );

        let foundCurrent = currentId === null;
        let overlap = false;

        for (const row of rows) {
            // Bỏ qua chính bản ghi đang được cập nhật
            if (row.id === currentId) {
                foundCurrent = true;
                continue;
            }

            // Không phân lại cùng một ca trong cùng ngày
            // Kể cả khi ca trước đó đang ở trạng thái OFF
            if (row.shiftId === shift.id) {
                return "DUPLICATE_SCHEDULE";
            }

            // Ca nghỉ không chiếm thời gian làm việc
            if (row.status === "OFF") {
                continue;
            }

            const old = readRange(assignedShift(row));

            // Kiểm tra hai ca làm việc có giao nhau hay không
            // Cho phép hai ca có thời gian tiếp nối nhau
            if (
                next.start < old.end &&
                next.end > old.start
            ) {
                overlap = true;
            }
        }

        // Kiểm tra bản ghi cần cập nhật có tồn tại hay không
        if (!foundCurrent) {
            return "SCHEDULE_NOT_FOUND";
        }

        return overlap ? "OVERLAPPING_SHIFT" : null;
    }

    // Kiểm tra nhân viên có đủ thời gian làm việc liên tục hay không
    function coversWorkingTime({
        employeeId,
        workDate,
        schedules,
        startTime,
        requiredSlots,
        allowAdjacent
    }) {
        // Yêu cầu xác định rõ có cho phép nối hai ca hay không
        if (typeof allowAdjacent !== "boolean") {
            throw new TypeError(
                "Cần chỉ rõ có cho phép dùng hai ca liền kề hay không."
            );
        }

        const start = toMinutes(startTime);

        // Kiểm tra giờ bắt đầu và số khung giờ cần thiết
        if (
            !Number.isFinite(start) ||
            !Number.isSafeInteger(requiredSlots) ||
            requiredSlots <= 0
        ) {
            return false;
        }

        const end = start + requiredSlots * slotMinutes;

        // Không cho phép thực hiện dịch vụ qua ngày hôm sau
        if (end > 24 * 60) {
            return false;
        }

        const ranges = [];

        const rows = schedulesForDay(
            schedules,
            employeeId,
            workDate
        );

        // Chỉ lấy những ca nhân viên đang làm việc
        for (const row of rows) {
            if (row.status === "WORKING") {
                ranges.push(
                    readRange(assignedShift(row))
                );
            }
        }

        // Sắp xếp ca làm việc theo giờ bắt đầu tăng dần
        ranges.sort((left, right) => left.start - right.start);

        let cursor = start;

        for (const range of ranges) {
            // Bỏ qua những ca đã kết thúc
            if (range.end <= cursor) {
                continue;
            }

            // Không đủ thời gian liên tục do có khoảng nghỉ
            if (range.start > cursor) {
                return false;
            }

            // Đã đủ thời gian thực hiện toàn bộ dịch vụ
            if (range.end >= end) {
                return true;
            }

            // Tiếp tục kiểm tra ca tiếp theo nếu được phép nối ca
            if (allowAdjacent) {
                cursor = range.end;
            }
        }

        return false;
    }

    // Chuyển thời gian ca làm việc thành thời điểm theo giờ Việt Nam
    function absoluteRange(workDate, shift) {
        const { start, end } = readRange(shift);

        const midnight = Date.parse(
            workDate + "T00:00:00+07:00"
        );

        return {
            start: midnight + start * 60000,
            end: midnight + end * 60000
        };
    }

    // Tìm lịch hẹn bị ảnh hưởng khi đổi ca hoặc cho nhân viên nghỉ
    function findAffectedAppointmentId(
        schedule,
        nextShift,
        appointments
    ) {
        checkId(schedule.employeeId);
        checkWorkDate(schedule.workDate);

        // Ca đã nghỉ không còn thời gian làm việc cần kiểm tra
        if (schedule.status === "OFF") {
            return null;
        }

        if (schedule.status !== "WORKING") {
            throw new RangeError(
                "Trạng thái phân ca không hợp lệ."
            );
        }

        // Xác định thời gian ca làm việc hiện tại
        const old = absoluteRange(
            schedule.workDate,
            assignedShift(schedule)
        );

        // nextShift bằng null khi chuyển ca sang trạng thái OFF
        const next = nextShift === null
            ? null
            : absoluteRange(schedule.workDate, nextShift);

        for (const item of appointments) {
            // Bỏ qua những lịch hẹn đã giải phóng thời gian
            if (RELEASED_STATUSES.has(item.status)) {
                continue;
            }

            // Ngăn xử lý sai khi trạng thái lịch hẹn không hợp lệ
            if (!BUSY_STATUSES.has(item.status)) {
                throw new RangeError(
                    "Trạng thái lịch hẹn không hợp lệ."
                );
            }

            checkId(item.employeeId);

            // Chỉ xét nhân viên thực tế được phân công
            if (item.employeeId !== schedule.employeeId) {
                continue;
            }

            const start = item.startTime instanceof Date
                ? item.startTime.getTime()
                : NaN;

            const end = item.endTime instanceof Date
                ? item.endTime.getTime()
                : NaN;

            if (!(start < end)) {
                throw new RangeError(
                    "Thời gian lịch hẹn không hợp lệ."
                );
            }

            // Xác định phần thời gian lịch hẹn nằm trong ca hiện tại
            const from = Math.max(start, old.start);
            const to = Math.min(end, old.end);

            // Lịch hẹn không thuộc khoảng thời gian của ca hiện tại
            if (from >= to) {
                continue;
            }

            // Kiểm tra việc đổi ca hoặc nghỉ có làm gián đoạn lịch hẹn
            if (
                !next ||
                from < next.start ||
                to > next.end
            ) {
                checkId(item.id);

                return item.id;
            }
        }

        // Không có lịch hẹn nào bị ảnh hưởng
        return null;
    }

    // Trả về các hàm xử lý nghiệp vụ phân ca
    return {
        isValidShiftTime,
        isValidShiftRange,
        assignmentIssue,
        coversWorkingTime,
        findAffectedAppointmentId
    };
}