import "dotenv/config";

import assert from "node:assert/strict";

import {
    test,
    before,
    after,
    mock,
} from "node:test";

import {
    once,
} from "node:events";

import {
    randomBytes,
} from "node:crypto";

import {
    readdir,
} from "node:fs/promises";

import mysql from "mysql2/promise";

import Sequelize from "sequelize";

// Tạo tên database riêng cho từng lần kiểm thử.
const dbName =
    "pet_it14_" +
    randomBytes(8).toString("hex");

// Mật khẩu ngẫu nhiên chỉ sử dụng trong database kiểm thử.
const password =
    "Test!" +
    randomBytes(15).toString("hex");

const dayMs = 86400000;

// Xác định ngày hiện tại theo giờ Việt Nam.
const today = new Date(
    Date.now() + 7 * 3600000
).toISOString().slice(0, 10);

// Cố định thời điểm bắt đầu kiểm thử là 08:07.
const base = Date.parse(
    today + "T08:07:00+07:00"
);

const prefix = "/appointments";

const tokens = {};

// Các tài nguyên được khởi tạo khi chạy kiểm thử.
let adminDB;
let db;
let server;
let url;
let sweep;

let created = false;

// ID dữ liệu mẫu.
let e1;
let e2;

let p1;
let p2;

let serviceId;
let priceId;
let scheduleId;
let customerId;

// Xác định ngày kiểm thử cách ngày gốc n ngày.
function day(n) {
    return new Date(
        base + n * dayMs
    ).toISOString().slice(0, 10);
}

// Gửi request HTTP và kiểm tra mã trạng thái trả về.
async function api(
    actor,
    method,
    path,
    body,
    expected = 200
) {
    const headers = {};

    // Gắn token theo tài khoản kiểm thử.
    if (actor) {
        assert.ok(
            tokens[actor],
            "Thiếu token " + actor
        );

        headers.Authorization =
            "Bearer " + tokens[actor];
    }

    // Chỉ khai báo JSON khi có body.
    if (body !== undefined) {
        headers["Content-Type"] =
            "application/json";
    }

    const response = await fetch(
        url + path,
        {
            method,
            headers,

            body: JSON.stringify(body),

            signal: AbortSignal.timeout(20000),
        }
    );

    const json = await response.json();

    // Hỗ trợ một hoặc nhiều HTTP status hợp lệ.
    const codes = [expected].flat();

    // Kiểm tra chi tiết lỗi validation WALK_IN
    if (response.status === 422) {
        console.log("API:", path);

        console.log("Dữ liệu gửi lên:");
        console.dir(body, { depth: null });

        console.log("Chi tiết lỗi:");
        console.dir(json.errors, { depth: null });
    }

    assert.ok(
        codes.includes(response.status),

        method + " " + path +
        " cần " + codes +
        ", nhận " + response.status +
        " - " + json.message
    );

    // Kiểm tra quy ước success của hệ thống.
    assert.equal(
        json.success,
        response.ok
    );

    return {
        ...json,

        http: response.status,
    };
}

// Khởi tạo môi trường kiểm thử trước khi chạy các kịch bản.
before(async () => {
    // Chỉ thay đổi biến môi trường trong tiến trình kiểm thử.
    Object.assign(process.env, {
        NODE_ENV: "test",

        DB_HOST: "127.0.0.1",

        DB_NAME: dbName,

        JWT_ACCESS_SECRET:
            randomBytes(32).toString("hex"),

        JWT_ACCESS_TTL_SECONDS: "3600",
    });

    // Kết nối MySQL cục bộ để tạo database kiểm thử.
    adminDB = await mysql.createConnection({
        host: "127.0.0.1",

        port: Number(
            process.env.DB_PORT || 3306
        ),

        user: process.env.DB_USER || "root",

        password: process.env.DB_PASSWORD || "",
    });

    // Tạo database hoàn toàn mới.
    await adminDB.query(
        "CREATE DATABASE ?? CHARACTER SET utf8mb4",
        [dbName]
    );

    created = true;

    console.log(
        "Database kiểm thử",
        dbName
    );

    // Chỉ import Model sau khi đã thiết lập DB_NAME.
    db = await import(
        "../../src/models/index.js"
    );

    // Xác minh Sequelize đang kết nối đúng database kiểm thử.
    const [[info]] = await db.sequelize.query(
        "SELECT DATABASE() AS dbName"
    );

    assert.equal(
        info.dbName,

        dbName,

        "Dừng vì kết nối sai database"
    );

    // Đọc các migration theo thứ tự tên file.
    const dir = new URL(
        "../../migrations/",
        import.meta.url
    );

    const files = (
        await readdir(dir)
    )
        .filter(
            (file) => /\.c?js$/.test(file)
        )
        .sort();

    assert.ok(
        files.length,
        "Không tìm thấy migration"
    );

    // Chạy migration của dự án.
    for (const file of files) {
        const migration = (
            await import(
                new URL(file, dir)
            )
        ).default;

        await migration.up(
            db.sequelize.getQueryInterface(),

            Sequelize
        );
    }

    // Khởi tạo Express app thực tế của dự án.
    const {
        default: app,
    } = await import(
        "../../src/app.js"
    );

    // Import Service xử lý lịch hết hạn.
    const expiry = await import(
        "../../src/modules/appointment/appointment-expiry.service.js"
    );

    sweep = expiry.sweepExpiredAppointments;

    // Chỉ giả lập Date, giữ nguyên bộ đếm thời gian mạng.
    mock.timers.enable({
        apis: ["Date"],

        now: base,
    });

    // Mở HTTP server trên cổng trống.
    server = app.listen(
        0,
        "127.0.0.1"
    );

    await once(
        server,
        "listening"
    );

    url =
        "http://127.0.0.1:" +
        server.address().port +
        "/api/v1";

    // Tạo dữ liệu mẫu.
    await seed();
});

// Đóng kết nối và xóa đúng database kiểm thử vừa tạo.
after(async () => {
    // Khôi phục thời gian hệ thống.
    mock.timers.reset();

    try {
        // Đóng HTTP server.
        if (server?.listening) {
            await new Promise(
                (resolve) => server.close(resolve)
            );
        }

        // Đóng kết nối Sequelize.
        if (db) {
            await db.sequelize.close();
        }
    } finally {
        try {
            // Chỉ xóa database được tạo thành công trong lần test này.
            if (
                created &&
                /^pet_it14_[a-f0-9]{16}$/.test(dbName)
            ) {
                await adminDB.query(
                    "DROP DATABASE ??",
                    [dbName]
                );
            }
        } finally {
            await adminDB?.end();
        }
    }
});

// Tạo tài khoản, hồ sơ, thú cưng, dịch vụ và phân ca.
async function seed() {
    const {
        hashPassword,
    } = await import(
        "../../src/utils/password.util.js"
    );

    const passwordHash =
        await hashPassword(password);

    const users = {};

    // 1. Tạo các tài khoản thử nghiệm.
    for (const [key, role] of Object.entries({
        a: "ADMIN",

        c: "CUSTOMER",

        d: "CUSTOMER",

        s: "STAFF",

        t: "STAFF",
    })) {
        users[key] = await db.User.create({
            email: key + "@example.com",

            passwordHash,

            role,

            status: "ACTIVE",

            displayName: "Test " + key,
        });
    }

    // 2. Tạo loại thú cưng.
    const kind = await db.PetType.create({
        name: "Chó",

        status: "ACTIVE",
    });

    // 3. Tạo giống thú cưng.
    const breed = await db.Breed.create({
        name: "Poodle",

        petTypeId: kind.id,

        status: "ACTIVE",
    });

    // Tạo hồ sơ và thú cưng cho từng khách hàng.
    async function customer(key, phone) {
        const owner = await db.Customer.create({
            userId: users[key].id,

            fullName: "Khách " + key,

            phone,
        });

        return db.Pet.create({
            customerId: owner.id,

            breedId: breed.id,

            name: "Milo " + key,

            weight: 4,

            furType: "SHORT",
        });
    }

    // 4. Tạo hai khách hàng và hai thú cưng.
    const pet = await customer(
        "c",
        "0900000001"
    );

    customerId = pet.customerId;

    p1 = pet.id;

    p2 = (
        await customer(
            "d",
            "0900000002"
        )
    ).id;

    // 5. Tạo danh mục dịch vụ.
    const category =
        await db.ServiceCategory.create({
            name: "Vệ sinh",

            status: "ACTIVE",
        });

    // 6. Tạo dịch vụ đơn.
    const service = await db.Service.create({
        categoryId: category.id,

        name: "Tắm",

        serviceType: "SINGLE",

        status: "ACTIVE",
    });

    serviceId = service.id;

    // 7. Tạo bảng giá.
    const price = await db.ServicePrice.create({
        serviceId,

        petTypeId: kind.id,

        furType: "SHORT",

        minWeight: 0,

        maxWeight: null,

        price: 150000,

        duration: 60,

        status: "ACTIVE",
    });

    priceId = price.id;

    // 8. Tạo ca sáng.
    const morning = await db.Shift.create({
        name: "Sáng",

        startTime: "08:00:00",

        endTime: "12:00:00",

        status: "ACTIVE",
    });

    // 9. Tạo ca chiều liền với ca sáng.
    const afternoon = await db.Shift.create({
        name: "Chiều",

        startTime: "12:00:00",

        endTime: "18:00:00",

        status: "ACTIVE",
    });

    // 10. Tạo nhân viên và phân ca trong 10 ngày.
    for (const [key, code, phone] of [
        ["s", "NV001", "0910000001"],

        ["t", "NV002", "0910000002"],
    ]) {
        const employee = await db.Employee.create({
            userId: users[key].id,

            employeeCode: code,

            fullName: "Nhân viên " + key,

            phone,

            hireDate: day(-30),

            status: "ACTIVE",
        });

        if (key === "s") {
            e1 = employee.id;
        } else {
            e2 = employee.id;
        }

        for (let n = 0; n <= 9; n++) {
            for (const shift of [
                morning,
                afternoon,
            ]) {
                const schedule =
                    await db.EmployeeSchedule.create({
                        employeeId: employee.id,

                        shiftId: shift.id,

                        workDate: day(n),

                        // Ngày thứ 7 cho cả hai nhân viên nghỉ chiều.
                        status:
                            n === 7 &&
                            shift === afternoon
                                ? "OFF"
                                : "WORKING",
                    });

                if (
                    key === "s" &&
                    n === 1 &&
                    shift === morning
                ) {
                    scheduleId = schedule.id;
                }
            }
        }
    }

    // 11. Đăng nhập thông qua API thực tế để lấy JWT.
    for (const [key, user] of Object.entries(users)) {
        const login = await api(
            null,
            "POST",
            "/auth/login",
            {
                email: user.email,

                password,
            }
        );

        tokens[key] = login.data.accessToken;

        assert.ok(tokens[key]);
    }
}

// Chuẩn bị dữ liệu đặt lịch.
function booking(
    petId,
    n,
    time,
    employeeId = null
) {
    return {
        petId,

        serviceIds: [serviceId],

        workDate: day(n),

        time,

        requestedEmployeeId: employeeId,
    };
}

// Khách hàng thứ nhất đặt lịch online.
async function book(
    n,
    time,
    employeeId = null
) {
    const result = await api(
        "c",

        "POST",

        prefix,

        booking(
            p1,
            n,
            time,
            employeeId
        ),

        201
    );

    return result.data;
}

// Gửi yêu cầu cập nhật một lịch hẹn.
function patch(
    actor,
    id,
    action,
    body = {},
    code = 200
) {
    return api(
        actor,

        "PATCH",

        prefix + "/" + id + "/" + action,

        body,

        code
    );
}

// Đọc toàn bộ dữ liệu liên quan đến một lịch hẹn.
async function snapshot(id) {
    const row = await db.Appointment.findByPk(
        id,
        {
            raw: true,
        }
    );

    const options = {
        where: {
            appointmentId: id,
        },

        raw: true,
    };

    const slots = await db.ReservedSlot.findAll({
        ...options,

        order: [
            ["slotTime", "ASC"],
        ],
    });

    const details =
        await db.AppointmentDetail.findAll({
            ...options,

            order: [
                ["id", "ASC"],
            ],
        });

    const history =
        await db.AppointmentHistory.findAll({
            ...options,

            order: [
                ["id", "ASC"],
            ],
        });

    return {
        row,
        slots,
        details,
        history,
    };
}

// Kiểm tra trạng thái, giá, thời lượng, khung giờ và lịch sử.
async function verify(
    id,
    status,
    action
) {
    const result = await snapshot(id);

    const {
        row,
        slots,
        details,
        history,
    } = result;

    // Kiểm tra trạng thái và lịch sử cuối cùng.
    assert.equal(
        row.status,
        status
    );

    assert.equal(
        history.at(-1).action,
        action
    );

    assert.equal(
        history.at(-1).newStatus,
        status
    );

    // Kiểm tra giá và thời lượng của dịch vụ mẫu.
    assert.equal(details.length, 1);

    assert.equal(
        Number(details[0].price),
        150000
    );

    assert.equal(
        Number(row.totalPrice),
        150000
    );

    assert.equal(
        row.totalDuration,
        60
    );

    assert.equal(
        +row.endTime - +row.startTime,
        3600000
    );

    // Xác định các khung giờ chính xác phải tồn tại.
    const expected = [];

    if (
        [
            "PENDING",
            "CONFIRMED",
        ].includes(status)
    ) {
        const first =
            Math.floor(
                +row.startTime / 900000
            ) * 900000;

        for (
            let ms = first;
            ms < +row.endTime;
            ms += 900000
        ) {
            expected.push([
                row.employeeId,

                row.petId,

                ms,
            ]);
        }
    }

    // Đối chiếu từng khung giờ trong database.
    assert.deepEqual(
        slots.map((slot) => [
            slot.employeeId,

            slot.petId,

            +slot.slotTime,
        ]),

        expected
    );

    return result;
}

// Kiểm tra giờ trống, phân quyền và các module liên quan.
test(
    "01 - Đặt lịch online, phân quyền và bảo vệ dữ liệu",
    async () => {
        const body = {
            petId: p1,

            serviceIds: [serviceId],

            workDate: day(1),
        };

        // AP01 - Tìm giờ trống.
        const times = await api(
            "c",
            "POST",
            prefix + "/available-times",
            body
        );

        // Dịch vụ kéo dài từ 11:30 đến 12:30 qua hai ca liền nhau.
        assert.ok(
            times.data.availableTimes.includes("11:30")
        );

        // Ngày thứ 7 cả hai nhân viên đều nghỉ ca chiều.
        const off = await api(
            "c",
            "POST",
            prefix + "/available-times",
            {
                ...body,

                workDate: day(7),
            }
        );

        assert.ok(
            !off.data.availableTimes.includes("11:30")
        );

        // Kiểm tra JWT và phân quyền.
        await api(
            null,
            "GET",
            prefix,
            undefined,
            401
        );

        await api(
            "c",
            "GET",
            prefix,
            undefined,
            403
        );

        await api(
            "s",
            "GET",
            prefix + "/me",
            undefined,
            403
        );

        // CUSTOMER không được tự truyền customerId.
        await api(
            "c",
            "GET",
            prefix + "/me?customerId=1",
            undefined,
            422
        );

        // Không nhận giờ không đúng bước 15 phút.
        await api(
            "c",
            "POST",
            prefix,
            {
                ...body,

                time: "09:17",
            },
            422
        );

        // AP02 - Hai nhân viên cùng khối lượng công việc.
        const a = await book(
            1,
            "11:30"
        );

        // Chọn nhân viên có ID nhỏ nhất.
        assert.equal(
            a.employeeId,
            e1
        );

        await verify(
            a.id,
            "PENDING",
            "CREATED"
        );

        // Nhân viên thứ hai có tổng thời lượng thấp hơn.
        const b = await book(
            1,
            "13:00"
        );

        assert.equal(
            b.employeeId,
            e2
        );

        const path = prefix + "/" + a.id;

        // Khách hàng khác không được xem lịch.
        await api(
            "d",
            "GET",
            path,
            undefined,
            404
        );

        // Nhân viên không được phân công không được xem.
        await api(
            "t",
            "GET",
            path,
            undefined,
            404
        );

        // AP05 - Khách hàng xem lịch của mình.
        const mine = await api(
            "c",
            "GET",
            prefix + "/me"
        );

        assert.ok(
            mine.data.some(
                (item) => item.id === a.id
            )
        );

        // AP06 - Nhân viên xem lịch được giao.
        const assigned = await api(
            "s",
            "GET",
            prefix + "/assigned"
        );

        assert.ok(
            assigned.data.some(
                (item) => item.id === a.id
            )
        );

        assert.ok(
            !assigned.data.some(
                (item) => item.id === b.id
            )
        );

        // AP07 - ADMIN xem danh sách và phân trang.
        const page = await api(
            "a",
            "GET",
            prefix + "?status=PENDING&limit=1"
        );

        assert.equal(
            page.data.length,
            1
        );

        assert.equal(
            page.pagination.totalItems,
            2
        );

        // AP08 - Kiểm tra dữ liệu nhạy cảm.
        for (const actor of ["c", "s"]) {
            const { data } = await api(
                actor,
                "GET",
                path
            );

            assert.ok(
                !("phone" in data.customer)
            );

            assert.ok(
                !("createdBy" in data)
            );

            assert.ok(
                !("newData" in data.histories[0])
            );

            assert.ok(
                !("addedBy" in data.details[0])
            );
        }

        // Phần 9 - ADMIN xem hồ sơ khách.
        await api(
            "a",
            "GET",
            "/customers/" + customerId
        );

        // Phần 10 - Chặn nhân viên nghỉ việc.
        await api(
            "a",
            "PATCH",
            "/employees/" + e1 + "/status",
            {
                status: "INACTIVE",
            },
            409
        );

        // Phần 11 - Chặn xóa thú cưng đang có lịch.
        await api(
            "c",
            "DELETE",
            "/pets/" + p1,
            undefined,
            409
        );

        // Phần 12 - Chặn xóa dịch vụ đang có lịch.
        await api(
            "a",
            "DELETE",
            "/services/" + serviceId,
            undefined,
            409
        );

        // Phần 13 - Chặn chuyển ca sang OFF khi đang có lịch.
        await api(
            "a",
            "PATCH",
            "/employee-schedules/" +
                scheduleId +
                "/status",
            {
                status: "OFF",
            },
            409
        );

        // AP10 - Từ chối thiếu lý do.
        await patch(
            "a",
            a.id,
            "reject",
            {},
            422
        );

        // ADMIN từ chối hợp lệ.
        await patch(
            "a",
            a.id,
            "reject",
            {
                reason: "Kiểm thử từ chối",
            }
        );

        await verify(
            a.id,
            "REJECTED",
            "STATUS_CHANGED"
        );

        // Hủy lịch thứ hai để kết thúc kịch bản.
        await patch(
            "c",
            b.id,
            "cancel"
        );
    }
);

test(
    "02 - WALK_IN, PHONE, phiên tiếp nhận và NO_SHOW",
    async () => {
        const originalTime = Date.now();
        // Lưu token ban đầu để khôi phục sau khi kiểm thử.
        const originalTokens = {
            ...tokens,
        };
        try {
            const phone = booking(
                p1,
                2,
                "10:00",
                e1
            );

            // STAFF chưa tra cứu khách hàng.
            await api(
                "s",
                "POST",
                prefix + "/phone",
                phone,
                403
            );

            // STAFF tra cứu khách hàng theo số điện thoại.
            await api(
                "s",
                "GET",
                "/customers/lookup?phone=0900000001"
            );

            // AP04 - Đặt lịch qua điện thoại.
            const call = (
                await api(
                    "s",
                    "POST",
                    prefix + "/phone",
                    phone,
                    201
                )
            ).data;

            const a = await verify(
                call.id,
                "CONFIRMED",
                "CREATED"
            );

            assert.equal(
                a.row.bookingSource,
                "PHONE"
            );

            // Khách đặt qua điện thoại chưa có mặt.
            assert.equal(
                a.row.arrivedAt,
                null
            );

            // Không được xác nhận lại lịch đã CONFIRMED.
            await patch(
                "a",
                call.id,
                "confirm",
                {},
                409
            );

            // AP03 - Khách đến trực tiếp lúc 08:07.
            const walk = (
                await api(
                    "a",
                    "POST",
                    prefix + "/walk-in",
                    {
                        petId: p2,
                        serviceIds: [serviceId],
                        immediate: true,
                        requestedEmployeeId: e2,
                    },
                    201
                )
            ).data;

            const w = await verify(
                walk.id,
                "CONFIRMED",
                "CREATED"
            );

            assert.equal(
                w.row.bookingSource,
                "WALK_IN"
            );

            // WALK_IN phục vụ ngay phải ghi nhận khách đã đến.
            assert.ok(
                w.row.arrivedAt != null,
                "WALK_IN phục vụ ngay phải có arrivedAt"
            );

            // Đã có mặt nhưng chưa hoàn tất tiếp nhận.
            assert.equal(
                w.row.checkedInAt,
                null
            );

            // 08:07–09:07 phải giữ 5 khung giờ.
            assert.equal(
                w.slots.length,
                5
            );

            // CUSTOMER không được hủy sát giờ.
            await patch(
                "d",
                walk.id,
                "cancel",
                {},
                409
            );

            // STAFF không phụ trách lịch.
            await patch(
                "s",
                walk.id,
                "no-show",
                {},
                404
            );

            // CUSTOMER không có quyền đánh dấu NO_SHOW.
            await patch(
                "d",
                walk.id,
                "no-show",
                {},
                403
            );

            // WALK_IN đã có mặt, dù đủ 15 phút vẫn không được ghi vắng.
            mock.timers.setTime(
                base + 900000
            );

            await patch(
                "t",
                walk.id,
                "no-show",
                {
                    note: "Thử đánh dấu khách đã có mặt",
                },
                409
            );

            // Kiểm tra lịch không bị thay đổi khi ghi vắng thất bại.
            const walkAfter = await verify(
                walk.id,
                "CONFIRMED",
                "CREATED"
            );

            // Không được giải phóng khung giờ.
            assert.equal(
                walkAfter.slots.length,
                5
            );

            // Không được phát sinh thêm lịch sử.
            assert.equal(
                walkAfter.history.length,
                w.history.length
            );

            // Thời điểm khách đến phải được giữ nguyên.
            assert.equal(
                new Date(walkAfter.row.arrivedAt).getTime(),
                new Date(w.row.arrivedAt).getTime()
            );

            // ADMIN hủy lịch thử để giải phóng khung giờ.
            await patch(
                "a",
                walk.id,
                "cancel",
                {
                    reason: "Kết thúc kiểm thử WALK_IN",
                }
            );

            // Kiểm thử NO_SHOW bằng lịch PHONE chưa có mặt.
            const phoneStart = new Date(
                a.row.startTime
            ).getTime();

            // Đảm bảo thời điểm lịch PHONE hợp lệ.
            assert.ok(
                Number.isFinite(phoneStart),
                "Thời điểm bắt đầu lịch PHONE không hợp lệ"
            );

            // Thiếu đúng 1 mili giây trước mốc 15 phút.
            mock.timers.setTime(
                phoneStart + 899999
            );

            // Đăng nhập lại sau khi thay đổi thời gian giả lập.
            for (const actor of ["s", "a"]) {
                const login = await api(
                    null,
                    "POST",
                    "/auth/login",
                    {
                        email: actor + "@example.com",
                        password,
                    }
                );

                tokens[actor] = login.data.accessToken;

                assert.ok(tokens[actor]);
            }
            // Nhân viên chưa được đánh dấu vắng mặt.
            await patch(
                "s",
                call.id,
                "no-show",
                {},
                409
            );

            // Lịch vẫn phải giữ nguyên sau khi ghi vắng thất bại.
            const beforeNoShow = await verify(
                call.id,
                "CONFIRMED",
                "CREATED"
            );

            assert.equal(
                beforeNoShow.slots.length,
                a.slots.length
            );

            // Đúng 15 phút, khách chưa đến được phép ghi vắng.
            mock.timers.setTime(
                phoneStart + 900000
            );

            await patch(
                "s",
                call.id,
                "no-show",
                {
                    note: "Ca thử",
                }
            );

            // Kiểm tra kết quả đánh dấu vắng mặt.
            const end = await verify(
                call.id,
                "NO_SHOW",
                "STATUS_CHANGED"
            );

            // NO_SHOW phải giải phóng toàn bộ khung giờ.
            assert.equal(
                end.slots.length,
                0
            );

            // Khách chưa từng có mặt.
            assert.equal(
                end.row.arrivedAt,
                null
            );

            // Chưa thực hiện tiếp nhận.
            assert.equal(
                end.row.checkedInAt,
                null
            );

            // NO_SHOW không phải là hủy lịch.
            assert.equal(
                end.row.cancelledAt,
                null
            );

            // Kiểm tra ghi chú trong lịch sử.
            assert.equal(
                end.history.at(-1).note,
                "Ca thử"
            );

            // Không được đánh dấu vắng mặt lần thứ hai.
            await patch(
                "a",
                call.id,
                "no-show",
                {},
                409
            );
        } finally {
            // Khôi phục thời gian ban đầu.
            mock.timers.setTime(originalTime);

            // Khôi phục token để không ảnh hưởng các bài kiểm thử khác.
            Object.assign(tokens, originalTokens);
        }
    }
);

// Kiểm tra xác nhận, đổi lịch, rollback và giá đã chốt.
test(
    "03 - Xác nhận, đổi lịch, rollback và giữ giá cũ",
    async () => {
        const { id } = await book(
            3,
            "09:00",
            e1
        );

        // STAFF không được duyệt lịch.
        await patch(
            "s",
            id,
            "confirm",
            {},
            403
        );

        // AP09 - ADMIN xác nhận lịch.
        await patch(
            "a",
            id,
            "confirm"
        );

        const before = await verify(
            id,
            "CONFIRMED",
            "STATUS_CHANGED"
        );

        // AP12 - Xem giờ trống để đổi lịch.
        const path =
            prefix +
            "/" +
            id +
            "/reschedule-times?workDate=" +
            day(3);

        const { data } = await api(
            "c",
            "GET",
            path
        );

        // Đổi từ 09:00 sang 09:15 phải được hỗ trợ.
        assert.ok(
            data.availableTimes.includes("09:15")
        );

        // Không hiển thị chính giờ bắt đầu cũ.
        assert.ok(
            !data.availableTimes.includes("09:00")
        );

        // Khách hàng khác không được truy cập.
        await api(
            "d",
            "GET",
            path,
            undefined,
            404
        );

        const move = {
            workDate: day(3),

            time: "09:15",
        };

        let reached = false;

        // Cố tình gây lỗi khi ghi lịch sử đổi lịch.
        db.AppointmentHistory.addHook(
            "beforeCreate",

            "it14Fail",

            (event) => {
                if (
                    event.appointmentId === id &&

                    event.action === "RESCHEDULED"
                ) {
                    reached = true;

                    throw new Error(
                        "IT14 rollback"
                    );
                }
            }
        );

        try {
            await patch(
                "c",
                id,
                "reschedule",
                move,
                500
            );

            // Đảm bảo lỗi xảy ra đúng lúc ghi lịch sử.
            assert.ok(
                reached,

                "Request lỗi trước khi tới thao tác ghi lịch sử"
            );

            // Toàn bộ dữ liệu phải giống trước khi đổi.
            assert.deepEqual(
                await snapshot(id),

                before
            );
        } finally {
            // Gỡ lỗi giả lập để không ảnh hưởng bài kiểm thử khác.
            db.AppointmentHistory.removeHook(
                "beforeCreate",

                "it14Fail"
            );
        }

        // Thay đổi bảng giá hiện hành.
        const where = {
            id: priceId,
        };

        await db.ServicePrice.update(
            {
                price: 220000,
            },
            {
                where,
            }
        );

        try {
            // AP13 - Khách đổi lịch thành công.
            await patch(
                "c",
                id,
                "reschedule",
                move
            );

            const moved = await verify(
                id,
                "PENDING",
                "RESCHEDULED"
            );

            // Dịch vụ và đơn giá phải giữ nguyên.
            assert.deepEqual(
                moved.details,

                before.details
            );

            // Giờ mới cách giờ cũ 15 phút.
            assert.equal(
                +moved.row.startTime -
                    +before.row.startTime,

                900000
            );

            assert.equal(
                moved.row.confirmedAt,

                null
            );

            // Hạn giữ chỗ được thiết lập lại 30 phút.
            assert.equal(
                +moved.row.expiredAt,

                Date.now() + 1800000
            );
        } finally {
            // Khôi phục giá mẫu cho bài kiểm thử sau.
            await db.ServicePrice.update(
                {
                    price: 150000,
                },
                {
                    where,
                }
            );
        }

        // ADMIN xác nhận lại lịch vừa đổi.
        await patch(
            "a",
            id,
            "confirm"
        );

        // ADMIN đổi lịch đã xác nhận.
        await patch(
            "a",
            id,
            "reschedule",
            {
                ...move,

                time: "11:00",
            }
        );

        // ADMIN đổi lịch vẫn giữ CONFIRMED.
        await verify(
            id,
            "CONFIRMED",
            "RESCHEDULED"
        );

        await patch(
            "c",
            id,
            "cancel"
        );
    }
);

// Kiểm tra điều chuyển nhân viên và thu hồi quyền của người cũ.
test(
    "04 - Điều chuyển nhân viên, sự đồng ý và hủy lịch",
    async () => {
        // Khách chỉ định nhân viên thứ nhất.
        const { id } = await book(
            4,
            "10:00",
            e1
        );

        const path = prefix + "/" + id;

        // AP14 - Lấy danh sách nhân viên nhận thay.
        const { data } = await api(
            "a",

            "GET",

            path + "/reassignment-options"
        );

        assert.equal(
            data.requiresApproval,

            true
        );

        assert.deepEqual(
            data.employees.map(
                (employee) => employee.id
            ),

            [e2]
        );

        const input = {
            employeeId: e2,

            expectedHistoryId:
                data.expectedHistoryId,
        };

        // Chưa có sự đồng ý của khách.
        await patch(
            "a",
            id,
            "reassign",
            input,
            422
        );

        const before = await snapshot(id);

        input.approval = {
            approved: true,

            channel: "PHONE",
        };

        // AP15 - Điều chuyển thành công.
        await patch(
            "a",
            id,
            "reassign",
            input
        );

        const moved = await verify(
            id,
            "PENDING",
            "REASSIGNED"
        );

        // Nhân viên thực hiện đã thay đổi.
        assert.equal(
            moved.row.employeeId,

            e2
        );

        // Giữ nguyên lựa chọn ban đầu của khách.
        assert.equal(
            moved.row.requestedEmployeeId,

            e1
        );

        // Không gia hạn giữ chỗ do điều chuyển.
        assert.equal(
            +moved.row.expiredAt,

            +before.row.expiredAt
        );

        // Nhân viên cũ mất quyền truy cập.
        await api(
            "s",
            "GET",
            path,
            undefined,
            404
        );

        // Nhân viên mới được xem lịch.
        await api(
            "t",
            "GET",
            path
        );

        // Sử dụng mã lịch sử cũ phải bị từ chối.
        await patch(
            "a",
            id,
            "reassign",
            {
                ...input,

                employeeId: e1,
            },
            409
        );

        // Khách khác không được hủy.
        await patch(
            "d",
            id,
            "cancel",
            {},
            404
        );

        // AP11 - Khách sở hữu lịch thực hiện hủy.
        await patch(
            "c",
            id,
            "cancel",
            {
                reason: "Đổi kế hoạch",
            }
        );

        await verify(
            id,
            "CANCELLED",
            "STATUS_CHANGED"
        );

        // Không cho phép hủy lặp.
        await patch(
            "c",
            id,
            "cancel",
            {},
            409
        );
    }
);

// Kiểm tra xử lý đồng thời khi nhiều yêu cầu tranh cùng khung giờ.
test(
    "05 - Trùng nhân viên, trùng thú cưng và duyệt đồng thời",
    async () => {
        for (const samePet of [
            false,
            true,
        ]) {
            const n = samePet
                ? 6
                : 5;

            // Yêu cầu thứ nhất.
            const a = booking(
                p1,
                n,
                "09:00",
                e1
            );

            // Yêu cầu thứ hai giao thời gian với yêu cầu thứ nhất.
            const b = booking(
                samePet ? p1 : p2,

                n,

                "09:30",

                samePet ? e2 : e1
            );

            // Hai request cùng được gửi.
            const replies = await Promise.all([
                api(
                    "c",
                    "POST",
                    prefix,
                    a,
                    [201, 409]
                ),

                api(
                    samePet ? "c" : "d",
                    "POST",
                    prefix,
                    b,
                    [201, 409]
                ),
            ]);

            // Phải có đúng một yêu cầu thành công.
            assert.deepEqual(
                replies
                    .map(
                        (result) => result.http
                    )
                    .sort(),

                [201, 409]
            );

            const { id } = replies.find(
                (result) => result.http === 201
            ).data;

            await verify(
                id,
                "PENDING",
                "CREATED"
            );

            // ADMIN đồng thời xác nhận và từ chối một lịch.
            const pair = await Promise.all([
                patch(
                    "a",
                    id,
                    "confirm",
                    {},
                    [200, 409]
                ),

                patch(
                    "a",
                    id,
                    "reject",
                    {
                        reason: "Kiểm tra đồng thời",
                    },
                    [200, 409]
                ),
            ]);

            // Chỉ một thao tác được phép thay đổi trạng thái.
            assert.deepEqual(
                pair
                    .map(
                        (result) => result.http
                    )
                    .sort(),

                [200, 409]
            );

            const final =
                pair[0].http === 200
                    ? "CONFIRMED"
                    : "REJECTED";

            const result = await verify(
                id,
                final,
                "STATUS_CHANGED"
            );

            // Một lần tạo và một lần thay đổi trạng thái.
            assert.equal(
                result.history.length,

                2
            );

            if (final === "CONFIRMED") {
                await patch(
                    "a",
                    id,
                    "cancel"
                );
            }
        }
    }
);

// Kiểm tra giữ nguyên lịch cũ khi thời gian mới bị chiếm.
test(
    "06 - Đổi sang giờ bận và xung đột với đặt lịch mới",
    async () => {
        // Khách thứ nhất có lịch lúc 09:00.
        const old = await book(
            8,
            "09:00",
            e1
        );

        // Khách thứ hai đặt cùng nhân viên lúc 11:00.
        const other = booking(
            p2,
            8,
            "11:00",
            e1
        );

        const busy = (
            await api(
                "d",
                "POST",
                prefix,
                other,
                201
            )
        ).data;

        const prev = await snapshot(old.id);

        const move = {
            workDate: day(8),

            time: "11:00",
        };

        // Đổi sang giờ đang bận.
        await patch(
            "c",
            old.id,
            "reschedule",
            move,
            409
        );

        // Lịch cũ phải được giữ nguyên.
        assert.deepEqual(
            await snapshot(old.id),

            prev
        );

        // Khách thứ hai hủy lịch để giải phóng giờ.
        await patch(
            "d",
            busy.id,
            "cancel"
        );

        // Hai khách cùng muốn nhận khung 11:00.
        const [a, b] = await Promise.all([
            patch(
                "c",
                old.id,
                "reschedule",
                move,
                [200, 409]
            ),

            api(
                "d",
                "POST",
                prefix,
                other,
                [201, 409]
            ),
        ]);

        if (a.http === 200) {
            // Đổi lịch thành công, đặt lịch mới thất bại.
            assert.equal(
                b.http,
                409
            );

            const moved = await verify(
                old.id,
                "PENDING",
                "RESCHEDULED"
            );

            // Lịch chuyển từ 09:00 sang 11:00.
            assert.equal(
                +moved.row.startTime -
                    +prev.row.startTime,

                7200000
            );
        } else {
            // Đặt lịch mới thành công, đổi lịch thất bại.
            assert.equal(
                b.http,
                201
            );

            // Kiểm tra toàn bộ dữ liệu lịch cũ.
            assert.deepEqual(
                await snapshot(old.id),

                prev
            );

            await patch(
                "d",
                b.data.id,
                "cancel"
            );
        }

        await patch(
            "c",
            old.id,
            "cancel"
        );
    }
);

// Kiểm tra chính xác mốc thời gian khách được phép hủy lịch.
test(
    "07 - Hủy lịch tại mốc 120 phút",
    async () => {
        // ADMIN tạo hai lịch qua điện thoại lúc 10:30.
        const a = await api(
            "a",
            "POST",
            prefix + "/phone",
            booking(
                p1,
                0,
                "10:30",
                e1
            ),
            201
        );

        const b = await api(
            "a",
            "POST",
            prefix + "/phone",
            booking(
                p2,
                0,
                "10:30",
                e2
            ),
            201
        );

        const edge = Date.parse(
            day(0) + "T08:30:00+07:00"
        );

        // Đúng 2 tiếng trước giờ bắt đầu.
        mock.timers.setTime(edge);

        await patch(
            "c",
            a.data.id,
            "cancel"
        );

        // Thiếu đúng 1 mili giây so với thời hạn cho phép.
        mock.timers.setTime(
            edge + 1
        );

        await patch(
            "d",
            b.data.id,
            "cancel",
            {},
            409
        );

        // ADMIN hủy sát giờ nhưng không nhập lý do.
        await patch(
            "a",
            b.data.id,
            "cancel",
            {},
            422
        );

        // ADMIN hỗ trợ hủy có lý do.
        await patch(
            "a",
            b.data.id,
            "cancel",
            {
                reason: "Hỗ trợ hủy sát giờ",
            }
        );

        await verify(
            b.data.id,
            "CANCELLED",
            "STATUS_CHANGED"
        );

        // Đưa thời gian về mốc tròn giây cho bài kiểm thử sau.
        mock.timers.setTime(
            edge + 1000
        );
    }
);

// Kiểm tra hạn giữ chỗ, đổi lịch và xử lý đồng thời.
test(
    "08 - JOB01 hết hạn và không tạo lịch sử trùng",
    async () => {
        const now = Date.now();

        // Tạo ba lịch PENDING.
        const a = await book(
            9,
            "09:00",
            e1
        );

        const b = await book(
            9,
            "10:00",
            e1
        );

        const c = await book(
            9,
            "11:00",
            e1
        );

        // ADMIN xác nhận lịch C.
        await patch(
            "a",
            c.id,
            "confirm"
        );

        // Sau khi đặt được một phút, khách đổi lịch B.
        mock.timers.setTime(
            now + 60000
        );

        await patch(
            "c",
            b.id,
            "reschedule",
            {
                workDate: day(9),

                time: "13:00",
            }
        );

        // Đưa đồng hồ tới đúng hạn giữ chỗ ban đầu.
        mock.timers.setTime(
            now + 1800000
        );

        // Hai lượt quét cùng được thực hiện.
        const runs = await Promise.all([
            sweep(),

            sweep(),
        ]);

        assert.equal(
            runs[0].failed +
                runs[1].failed,

            0
        );

        // Chỉ lịch A được phép hết hạn.
        assert.equal(
            runs[0].cancelled +
                runs[1].cancelled,

            1
        );

        const ended = await verify(
            a.id,
            "CANCELLED",
            "EXPIRED"
        );

        // Hệ thống tự động xử lý.
        assert.equal(
            ended.history.at(-1).changedBy,

            null
        );

        // Không ghi lịch sử EXPIRED nhiều lần.
        assert.equal(
            ended.history.filter(
                (item) =>
                    item.action === "EXPIRED"
            ).length,

            1
        );

        // Lịch B đã được gia hạn sau khi đổi.
        await verify(
            b.id,
            "PENDING",
            "RESCHEDULED"
        );

        // Lịch C đã xác nhận không bị hủy.
        await verify(
            c.id,
            "CONFIRMED",
            "STATUS_CHANGED"
        );

        // Tiến tới mốc hết hạn mới của lịch B.
        mock.timers.setTime(
            now + 1860000
        );

        const next = await sweep();

        assert.equal(
            next.cancelled,

            1
        );

        await verify(
            b.id,
            "CANCELLED",
            "EXPIRED"
        );

        // Quét lại không được hủy thêm lần nữa.
        const repeated = await sweep();

        assert.equal(
            repeated.cancelled,

            0
        );
    }
);

// Kiểm tra dữ liệu sau toàn bộ kịch bản tích hợp.
test(
    "09 - Kiểm tra toàn vẹn lịch, khung giờ và lịch sử",
    async () => {
        const rows = await db.Appointment.findAll({
            raw: true,
        });

        const employees = new Set();

        const pets = new Set();

        let count = 0;

        for (const row of rows) {
            const {
                history,
            } = await snapshot(row.id);

            // Mỗi lịch phải bắt đầu bằng sự kiện CREATED.
            assert.equal(
                history[0].action,

                "CREATED"
            );

            // Trạng thái trước phải khớp trạng thái sau
            // của sự kiện ngay trước đó.
            for (
                let i = 1;
                i < history.length;
                i++
            ) {
                assert.equal(
                    history[i].oldStatus,

                    history[i - 1].newStatus
                );
            }

            // Đối chiếu trạng thái cuối và số lượng khung giờ.
            const checked = await verify(
                row.id,

                row.status,

                history.at(-1).action
            );

            for (const slot of checked.slots) {
                const empKey =
                    slot.employeeId +
                    "/" +
                    +slot.slotTime;

                const petKey =
                    slot.petId +
                    "/" +
                    +slot.slotTime;

                // Không trùng nhân viên.
                assert.ok(
                    !employees.has(empKey),

                    "Trùng nhân viên " + empKey
                );

                // Không trùng thú cưng.
                assert.ok(
                    !pets.has(petKey),

                    "Trùng thú cưng " + petKey
                );

                employees.add(empKey);

                pets.add(petKey);

                count++;
            }
        }

        // Không tồn tại khung giờ ngoài các lịch đã kiểm tra.
        assert.equal(
            await db.ReservedSlot.count(),

            count
        );

        // Mỗi lịch trong dữ liệu thử có đúng một dịch vụ.
        assert.equal(
            await db.AppointmentDetail.count(),

            rows.length
        );

        // Các kịch bản đã xử lý hết những lịch PENDING.
        assert.equal(
            await db.Appointment.count({
                where: {
                    status: "PENDING",
                },
            }),

            0
        );
    }
);

