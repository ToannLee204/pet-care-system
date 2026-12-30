import {
    Op,
    col,
    fn,
    where,
    QueryTypes
} from "sequelize";

import {
    sequelize,
    Shift,
    Employee
} from "../../models/index.js";

// Tạo mới ca làm việc
export function createShift(data) {
    return Shift.create(data, {
        fields: [
            "name",
            "startTime",
            "endTime",
            "description",
            "status"
        ]
    });
}

// Lấy danh sách ca làm việc có tìm kiếm, lọc và phân trang
export function findShifts({
    search,
    status,
    limit,
    offset
}) {
    const filters = {};

    // Lọc theo trạng thái hoạt động của ca
    if (status) {
        filters.status = status;
    }

    // Tìm kiếm theo tên ca làm việc
    // Sử dụng INSTR để xử lý ký tự đặc biệt như % và _
    if (search) {
        filters[Op.and] = [
            where(
                fn("INSTR", col("name"), search),
                {
                    [Op.gt]: 0
                }
            )
        ];
    }

    return Shift.findAndCountAll({
        where: filters,

        // Sắp xếp theo giờ bắt đầu, sau đó theo ID
        order: [
            ["startTime", "ASC"],
            ["id", "ASC"]
        ],

        limit,
        offset
    });
}

// Tìm thông tin chi tiết ca làm việc theo ID
export function findShiftById(id) {
    return Shift.findByPk(id);
}

// Lấy danh sách nhân viên đang hoặc đã sử dụng ca mẫu
// Đồng thời lấy ngày phân ca sớm nhất của từng nhân viên
export function findShiftUses(shiftId, transaction) {
    return sequelize.query(
        `
        SELECT
            employee_id AS employeeId,
            DATE_FORMAT(
                MIN(work_date),
                '%Y-%m-%d'
            ) AS firstDate
        FROM employee_schedules
        WHERE shift_id = :shiftId
        GROUP BY employee_id
        ORDER BY employee_id ASC
        `,
        {
            replacements: {
                shiftId
            },
            type: QueryTypes.SELECT,
            transaction
        }
    );
}

// Khóa các nhân viên liên quan trước khi cập nhật ca mẫu
export async function lockShiftEmployees(
    shiftId,
    transaction
) {
    const uses = await findShiftUses(
        shiftId,
        transaction
    );

    const locked = new Set();

    // Khóa từng nhân viên theo ID tăng dần để hạn chế deadlock
    for (const { employeeId } of uses) {
        const employee = await Employee.findByPk(
            employeeId,
            {
                attributes: ["id"],
                paranoid: false,
                transaction,
                lock: transaction.LOCK.UPDATE
            }
        );

        if (employee) {
            locked.add(employee.id);
        }
    }

    return locked;
}

// Tìm và khóa ca làm việc trước khi cập nhật
export function findShiftForUpdate(id, transaction) {
    return Shift.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE
    });
}

// Kiểm tra giờ mới có gây trùng ca của nhân viên hay không
export async function findOverlap(
    shiftId,
    next,
    transaction
) {
    const [row] = await sequelize.query(
        `
        SELECT
            a.employee_id AS employeeId,
            b.shift_id AS otherShiftId
        FROM employee_schedules a

        INNER JOIN employee_schedules b
            ON b.employee_id = a.employee_id
            AND b.work_date = a.work_date
            AND b.shift_id <> a.shift_id

        INNER JOIN shifts s
            ON s.id = b.shift_id

        WHERE a.shift_id = :shiftId
            AND a.status = 'WORKING'
            AND b.status = 'WORKING'
            AND s.start_time < :endTime
            AND s.end_time > :startTime

        LIMIT 1
        `,
        {
            replacements: {
                shiftId,
                startTime: next.startTime,
                endTime: next.endTime
            },
            type: QueryTypes.SELECT,
            transaction
        }
    );

    return row;
}

// Tìm các lịch hẹn có thời gian giao với ca làm việc hiện tại
export function findShiftAppointments(
    shift,
    transaction
) {
    return sequelize.query(
        `
        SELECT
            a.id,
            a.employee_id AS employeeId,
            a.status,
            a.start_time AS startTime,
            a.end_time AS endTime,
            DATE_FORMAT(
                es.work_date,
                '%Y-%m-%d'
            ) AS workDate

        FROM employee_schedules es

        INNER JOIN appointments a
            ON a.employee_id = es.employee_id
            AND a.start_time < TIMESTAMP(
                es.work_date,
                :endTime
            )
            AND a.end_time > TIMESTAMP(
                es.work_date,
                :startTime
            )

        WHERE es.shift_id = :id
            AND es.status = 'WORKING'
        `,
        {
            replacements: {
                id: shift.id,
                startTime: shift.startTime,
                endTime: shift.endTime
            },
            type: QueryTypes.SELECT,
            transaction
        }
    );
}

// Lưu thông tin ca làm việc trong transaction hiện tại
export function saveShift(
    shift,
    changes,
    transaction
) {
    return shift.update(changes, {
        transaction
    });
}