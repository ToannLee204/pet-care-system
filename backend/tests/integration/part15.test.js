import "dotenv/config";

import assert from "node:assert/strict";

import { test, before, after, mock } from "node:test";

import { once } from "node:events";

import { randomBytes } from "node:crypto";

import { readdir } from "node:fs/promises";

import mysql from "mysql2/promise";

import Sequelize from "sequelize";

// Tạo tên database riêng cho từng lần kiểm thử.
const dbName = "pet_it15_" + randomBytes(8).toString("hex");

// Mật khẩu ngẫu nhiên chỉ sử dụng trong database kiểm thử.
const password = "Test!" + randomBytes(15).toString("hex");

const dayMs = 86400000;

// Xác định ngày hiện tại theo giờ Việt Nam.
const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

// Cố định thời điểm bắt đầu kiểm thử là 08:07.
const base = Date.parse(today + "T08:07:00+07:00");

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
    return new Date(base + n * dayMs).toISOString().slice(0, 10);
}

// Gửi request HTTP và kiểm tra mã trạng thái trả về.
async function api(actor, method, path, body, expected = 200) {
    const headers = {};

    // Gắn token theo tài khoản kiểm thử.
    if (actor) {
        assert.ok(tokens[actor], "Thiếu token " + actor);

        headers.Authorization = "Bearer " + tokens[actor];
    }

    // Chỉ khai báo JSON khi có body.
    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url + path, {
        method,
        headers,

        body: JSON.stringify(body),

        signal: AbortSignal.timeout(20000),
    });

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

        method + " " + path + " cần " + codes + ", nhận " + response.status + " - " + json.message,
    );

    // Kiểm tra quy ước success của hệ thống.
    assert.equal(json.success, response.ok);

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

        JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),

        JWT_ACCESS_TTL_SECONDS: "3600",
    });

    // Kết nối MySQL cục bộ để tạo database kiểm thử.
    adminDB = await mysql.createConnection({
        host: "127.0.0.1",

        port: Number(process.env.DB_PORT || 3306),

        user: process.env.DB_USER || "root",

        password: process.env.DB_PASSWORD || "",
    });

    // Tạo database hoàn toàn mới.
    await adminDB.query("CREATE DATABASE ?? CHARACTER SET utf8mb4", [dbName]);

    created = true;

    console.log("Database kiểm thử", dbName);

    // Chỉ import Model sau khi đã thiết lập DB_NAME.
    db = await import("../../src/models/index.js");

    // Xác minh Sequelize đang kết nối đúng database kiểm thử.
    const [[info]] = await db.sequelize.query("SELECT DATABASE() AS dbName");

    assert.equal(
        info.dbName,

        dbName,

        "Dừng vì kết nối sai database",
    );

    // Đọc các migration theo thứ tự tên file.
    const dir = new URL("../../migrations/", import.meta.url);

    const files = (await readdir(dir)).filter((file) => /\.c?js$/.test(file)).sort();

    assert.ok(files.length, "Không tìm thấy migration");

    // Chạy migration của dự án.
    for (const file of files) {
        const migration = (await import(new URL(file, dir))).default;

        await migration.up(
            db.sequelize.getQueryInterface(),

            Sequelize,
        );
    }

    // Khởi tạo Express app thực tế của dự án.
    const { default: app } = await import("../../src/app.js");

    // Import Service xử lý lịch hết hạn.
    const expiry = await import("../../src/modules/appointment/appointment-expiry.service.js");

    sweep = expiry.sweepExpiredAppointments;

    // Chỉ giả lập Date, giữ nguyên bộ đếm thời gian mạng.
    mock.timers.enable({
        apis: ["Date"],

        now: base,
    });

    // Mở HTTP server trên cổng trống.
    server = app.listen(0, "127.0.0.1");

    await once(server, "listening");

    url = "http://127.0.0.1:" + server.address().port + "/api/v1";

    // Tạo dữ liệu mẫu.
    await seed();
    await setup15();
});

// Đóng kết nối và xóa đúng database kiểm thử vừa tạo.
after(async () => {
    // Khôi phục thời gian hệ thống.
    mock.timers.reset();

    try {
        // Đóng HTTP server.
        if (server?.listening) {
            await new Promise((resolve) => server.close(resolve));
        }

        // Đóng kết nối Sequelize.
        if (db) {
            await db.sequelize.close();
        }
    } finally {
        try {
            // Chỉ xóa database được tạo thành công trong lần test này.
            if (created && /^pet_it15_[a-f0-9]{16}$/.test(dbName)) {
                await adminDB.query("DROP DATABASE ??", [dbName]);
            }
        } finally {
            if (created)
                assert.equal(
                    (
                        await adminDB.query(
                            "SELECT SCHEMA_NAME FROM information_schema.schemata WHERE schema_name=?",
                            [dbName],
                        )
                    )[0].length,
                    0,
                );
            await adminDB?.end();
        }
    }
});

// Tạo tài khoản, hồ sơ, thú cưng, dịch vụ và phân ca.
async function seed() {
    const { hashPassword } = await import("../../src/utils/password.util.js");

    const passwordHash = await hashPassword(password);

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
    const pet = await customer("c", "0900000001");

    customerId = pet.customerId;

    p1 = pet.id;

    p2 = (await customer("d", "0900000002")).id;

    // 5. Tạo danh mục dịch vụ.
    const category = await db.ServiceCategory.create({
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
            for (const shift of [morning, afternoon]) {
                const schedule = await db.EmployeeSchedule.create({
                    employeeId: employee.id,

                    shiftId: shift.id,

                    workDate: day(n),

                    // Ngày thứ 7 cho cả hai nhân viên nghỉ chiều.
                    status: n === 7 && shift === afternoon ? "OFF" : "WORKING",
                });

                if (key === "s" && n === 1 && shift === morning) {
                    scheduleId = schedule.id;
                }
            }
        }
    }

    // 11. Đăng nhập thông qua API thực tế để lấy JWT.
    for (const [key, user] of Object.entries(users)) {
        const login = await api(null, "POST", "/auth/login", {
            email: user.email,

            password,
        });

        tokens[key] = login.data.accessToken;

        assert.ok(tokens[key]);
    }
}

// Chuẩn bị dữ liệu đặt lịch.
function booking(petId, n, time, employeeId = null) {
    return {
        petId,

        serviceIds: [serviceId],

        workDate: day(n),

        time,

        requestedEmployeeId: employeeId,
    };
}

// Khách hàng thứ nhất đặt lịch online.
async function book(n, time, employeeId = null) {
    const result = await api(
        "c",

        "POST",

        prefix,

        booking(p1, n, time, employeeId),

        201,
    );

    return result.data;
}

// Gửi yêu cầu cập nhật một lịch hẹn.
function patch(actor, id, action, body = {}, code = 200) {
    return api(
        actor,

        "PATCH",

        prefix + "/" + id + "/" + action,

        body,

        code,
    );
}

// Đọc toàn bộ dữ liệu liên quan đến một lịch hẹn.
async function snapshot(id) {
    const row = await db.Appointment.findByPk(id, {
        raw: true,
    });

    const options = {
        where: {
            appointmentId: id,
        },

        raw: true,
    };

    const slots = await db.ReservedSlot.findAll({
        ...options,

        order: [["slotTime", "ASC"]],
    });

    const details = await db.AppointmentDetail.findAll({
        ...options,

        order: [["id", "ASC"]],
    });

    const history = await db.AppointmentHistory.findAll({
        ...options,

        order: [["id", "ASC"]],
    });

    return {
        row,
        slots,
        details,
        history,
    };
}
import fs from "node:fs/promises";
import sharp from "sharp";
import { beforeEach, afterEach } from "node:test";
const eq = assert.strictEqual,
    same = assert.deepStrictEqual;
const minute = 60000,
    nine = base + 53 * minute,
    normal = { weight: 4, furType: "SHORT" };
const folder = new URL("../../uploads/care/", import.meta.url);
let prior, originalTokens, x, y, z, combo, other, dup;
const liveFiles = new Set();
const filePath = (v) => {
    assert.match(v, /^\/uploads\/care\/[a-f0-9-]{36}\.webp$/);
    return new URL(v.slice(14), folder);
};
const list = () =>
    fs.readdir(folder).catch((e) => {
        if (e.code === "ENOENT") return null;
        throw e;
    });
async function add(name, cost, duration, parts = []) {
    const service = await db.Service.create({
        categoryId: 1,
        name,
        serviceType: parts.length ? "COMBO" : "SINGLE",
        status: "ACTIVE",
    });
    for (const serviceId of parts) await db.ComboService.create({ comboId: service.id, serviceId });
    if (cost)
        await db.ServicePrice.create({
            serviceId: service.id,
            petTypeId: 1,
            furType: "SHORT",
            minWeight: 0,
            maxWeight: null,
            price: cost,
            duration,
            status: "ACTIVE",
        });
    return service.id;
}
async function setup15() {
    originalTokens = { ...tokens };
    prior = await list();
    x = await add("Nail", 50000, 15);
    y = await add("Trim", 80000, 15);
    z = await add("Extra", 90000, 45);
    combo = await add("Pair", 110000, 30, [x, y]);
    other = await add("Overlap", 120000, 60, [x, z]);
    dup = await add("Duplicate", 170000, 75, [1, x]);
}
async function clock(ms, actors = "stacd") {
    mock.timers.setTime(ms);
    for (const k of actors)
        tokens[k] = (
            await api(null, "POST", "/auth/login", { email: k + "@example.com", password })
        ).data.accessToken;
}
beforeEach(async () => {
    mock.timers.setTime(base);
    Object.assign(tokens, originalTokens);
    eq((await db.sequelize.query("SELECT DATABASE() AS n"))[0][0].n, dbName);
});
afterEach(async () => {
    if (!created || !db || db.sequelize.config.database !== dbName) return;
    for (const v of await db.CareImage.findAll()) liveFiles.add(v.imageUrl);
    for (const f of liveFiles)
        await fs.unlink(filePath(f)).catch((e) => {
            if (e.code !== "ENOENT") throw e;
        });
    liveFiles.clear();
    if (!prior && (await list())?.length === 0) await fs.rmdir(folder);
    for (const key of [
        "CareImage",
        "CareRecord",
        "Payment",
        "Invoice",
        "ReservedSlot",
        "AppointmentHistory",
        "AppointmentDetail",
        "Appointment",
    ])
        await db[key].destroy({ where: {}, force: true });
    mock.timers.setTime(base);
    Object.assign(tokens, originalTokens);
});
const ap = (i, s) => prefix + "/" + i + "/" + s;
const post = (i, s, b, code = 200, k = "t") =>
    api(k, "POST", ap(i, s), b, code).then((r) => r.data);
const arrive = (i, code = 200, k = "t") => patch(k, i, "arrival", {}, code);
const ci = (i, code = 200, k = "t", b = normal) => patch(k, i, "check-in", b, code);
const start = (i, code = 200, k = "t") => patch(k, i, "start", {}, code);
const ready = (i, code = 200, k = "t") => patch(k, i, "ready-for-pickup", {}, code);
const absent = (i, code = 200) => patch("t", i, "no-show", {}, code);
const quote = (i, b, code = 200) => post(i, "re-estimate", b, code);
const adjust = (i, b, c = 200) => post(i, "check-in-with-adjustment", b, c);
const extra = (i, ids, c = 200) => post(i, "additional-services/estimate", { serviceIds: ids }, c);
const apply = (i, b, c = 200) => post(i, "additional-services", b, c);
const offer = async (i, serviceIds) => ({
    serviceIds,
    quoteVersion: (await extra(i, serviceIds)).quoteVersion,
    customerApproved: true,
});
const cr = (i, b = { content: "Chăm sóc" }, c = 201, k = "t") => post(i, "care-records", b, c, k);
const edit = (i, r, b, c = 200, k = "t") => patch(k, i, "care-records/" + r, b, c);
const get = (k, path, c = 200) => api(k, "GET", path, undefined, c);
const invoices = (i) => db.Invoice.findAll({ where: { appointmentId: i } });
async function phone(time = "09:00", pet = p2, emp = e2, ids = [1], n = 0, channel = "phone") {
    const r = await api(
        "a",
        "POST",
        prefix + "/" + channel,
        { ...booking(pet, n, time, emp), serviceIds: ids },
        201,
    );
    const id = r.data.id;
    eq((await snapshot(id)).row.arrivedAt, null);
    return id;
}
async function checked() {
    let i = await phone();
    await ci(i);
    return i;
}
async function active() {
    let i = await checked();
    await clock(nine, "");
    await start(i);
    return i;
}
async function status(i, state, slots) {
    const s = await snapshot(i);
    eq(s.row.status, state);
    eq(s.history.at(-1).newStatus, state);
    if (slots !== undefined) eq(s.slots.length, slots);
    for (let j = 0; j < s.slots.length; j++)
        eq(+s.slots[j].slotTime, Math.floor(+s.row.startTime / 900000) * 900000 + j * 900000);
    return s;
}
async function billed(i, total) {
    const s = await status(i, "READY_FOR_PICKUP", 0),
        inv = await invoices(i);
    eq(inv.length, 1);
    eq(inv[0].status, "UNPAID");
    eq(+inv[0].totalAmount, total);
    eq(+s.row.totalPrice, total);
    eq(+inv[0].createdBy, (await db.Employee.findByPk(s.row.employeeId)).userId);
    eq(
        s.details.reduce((n, d) => n + Number(d.price), 0),
        total,
    );
    eq(
        s.details.reduce((n, d) => n + d.duration, 0),
        s.row.totalDuration,
    );
    eq(await db.Payment.count(), 0);
    assert.ok(s.row.readyAt);
    eq(s.row.completedAt, null);
    eq(s.history.at(-1).action, "STATUS_CHANGED");
    return inv[0];
}
async function race(...requests) {
    const rs = await Promise.all(requests);
    same(rs.map((r) => r.http).sort(), [200, 409]);
}
const png = sharp({ create: { width: 80, height: 60, channels: 3, background: "#6080ff" } })
    .png()
    .toBuffer();
async function image(
    i,
    r,
    type = "BEFORE",
    bytes = png,
    mime = "image/png",
    actor = "t",
    code = 201,
    field = "image",
    name = "sample.png",
) {
    const form = new FormData();
    if (bytes) form.append(field, new Blob([await bytes], { type: mime }), name);
    const res = await fetch(url + ap(i, "care-records/" + r + "/images?imageType=" + type), {
        method: "POST",
        headers: { Authorization: "Bearer " + tokens[actor] },
        body: form,
    });
    const j = await res.json();
    assert.ok([code].flat().includes(res.status), type + " " + res.status + " " + j.message);
    if (res.ok) {
        const row = await db.CareImage.findByPk(j.data.id);
        eq(row.careRecordId, r);
        eq(row.imageType, type);
        eq((await sharp(await fs.readFile(filePath(row.imageUrl))).metadata()).format, "webp");
    }
    return { ...j, http: res.status };
}
async function view(path, k, code) {
    const res = await fetch(new URL(path, url), {
        headers: { Authorization: "Bearer " + tokens[k] },
    });
    eq(res.status, code);
    const buf = Buffer.from(await res.arrayBuffer());
    if (code === 200) {
        eq(res.headers.get("content-type"), "image/webp");
        eq(res.headers.get("cache-control"), "private, no-store");
        eq((await sharp(buf).metadata()).format, "webp");
    }
}
test("DB migration và cột", async () => {
    const [cols] = await adminDB.query(
        "select TABLE_NAME t,COLUMN_NAME c,COLUMN_TYPE typ,IS_NULLABLE nullable,COLUMN_DEFAULT def,DATA_TYPE dt from information_schema.columns where table_schema=?",
        [dbName],
    );
    const [fk] = await adminDB.query(
        "select TABLE_NAME t,COLUMN_NAME c,REFERENCED_TABLE_NAME target from information_schema.key_column_usage where table_schema=? and referenced_table_name is not null",
        [dbName],
    );
    const [indexes] = await adminDB.query(
        'select TABLE_NAME t,INDEX_NAME n,GROUP_CONCAT(COLUMN_NAME order by SEQ_IN_INDEX) fields from information_schema.statistics where table_schema=? and NON_UNIQUE=0 and INDEX_NAME!="PRIMARY" group by TABLE_NAME,INDEX_NAME',
        [dbName],
    );
    console.log(
        "AUDIT schema",
        new Set(cols.map((c) => c.t)).size,
        cols.length,
        fk.length,
        indexes.length,
        JSON.stringify(cols.filter((c) => ["arrived_at", "edit_history"].includes(c.c))),
        JSON.stringify(indexes.map((x) => x.t + "." + x.fields)),
    );
    eq(new Set(cols.map((c) => c.t)).size, 21);
    eq(cols.length, 210);
    let issues = [],
        associations = 0;
    for (const m of Object.values(db.sequelize.models)) {
        for (const [k, a] of Object.entries(m.rawAttributes)) {
            const c = cols.find((v) => v.t === m.tableName && v.c === a.field);
            if (!c) {
                issues.push(m.name + "." + k);
                continue;
            }
            if (a.type.key === "ENUM" && a.values.some((v) => !c.typ.includes("'" + v + "'")))
                issues.push(k + " enum");
            if (a.allowNull === false && c.nullable !== "NO")
                issues.push(m.name + "." + k + " null");
            if (
                typeof a.defaultValue === "string" &&
                String(c.def).replaceAll("'", "") !== a.defaultValue
            )
                issues.push(m.name + "." + k + " default");
            if (a.type.key === "DECIMAL" && !c.typ.includes("decimal")) issues.push(k + " decimal");
        }
        for (let a of Object.values(m.associations)) {
            associations++;
            if (!a.target || !a.as) issues.push(m.name + " alias");
        }
    }
    for (let f of fk) {
        let m = Object.values(db.sequelize.models).find((v) => v.tableName === f.t);
        if (!Object.values(m.associations).some((a) => a.target.tableName === f.target))
            issues.push(f.t + "." + f.c + " relation");
    }
    console.log("AUDIT associations", associations, JSON.stringify(issues));
    same(issues, []);
    eq(cols.find((c) => c.c === "arrived_at").dt, "datetime");
    assert.ok(indexes.some((x) => x.t === "invoices" && x.fields === "appointment_id"));
});
test("DB 208 cột theo tài liệu và hai cột mới", async (t) => {
    let doc;
    try {
        doc = await fs.readFile(
            new URL("../../../../docs/03_TuDienDuLieu_PetCare(2).md", import.meta.url),
            "utf8",
        );
    } catch {
        return t.skip("Không tìm thấy tài liệu");
    }
    let expected = ["appointments.arrived_at", "care_records.edit_history"],
        table;
    for (const line of doc.split("\n")) {
        let h = line.match(/^## \d+\. \x60(\w+)\x60/);
        if (h) table = h[1];
        let k = line.match(
            /^\| \x60(\w+)\x60 \| \x60(?:INT|VARCHAR|CHAR|DATE|TIME|TEXT|TINYINT|BOOLEAN|DECIMAL|JSON|ENUM|BIGINT|SMALLINT|LONGTEXT)/i,
        );
        if (k) expected.push(table + "." + k[1]);
    }
    let [rows] = await adminDB.query(
        'select CONCAT(TABLE_NAME,".",COLUMN_NAME) f from information_schema.columns where table_schema=?',
        [dbName],
    );
    let actual = rows.map((r) => r.f);
    console.log(
        "AUDIT dictionary",
        expected.length,
        JSON.stringify(actual.filter((x) => !expected.includes(x))),
        JSON.stringify(expected.filter((x) => !actual.includes(x))),
    );
    same(actual.sort(), expected.sort());
});
test("DB kiểm tra giờ lệch", async () => {
    let i = await phone();
    let a = await db.Appointment.findByPk(i);
    a.startTime = new Date(+a.startTime + minute);
    await assert.rejects(a.validate());
    await clock(nine + minute, "t");
    await ci(i);
    await start(i);
    await (await db.Appointment.findByPk(i)).validate();
});
test("AP luồng 1 online", async () => {
    let { id: i } = await book(1, "09:00", e1);
    eq((await snapshot(i)).row.arrivedAt, null);
    await patch("a", i, "confirm");
    await arrive(i, 409, "a");
    await ci(i, 409, "a");
    await clock(nine + dayMs, "astc");
    await arrive(i, 404, "t");
    await arrive(i, 403, "c");
    await arrive(i, 200, "a");
    await arrive(i, 409, "s");
    let old = (await snapshot(i)).row.arrivedAt;
    await clock(nine + dayMs + 16 * minute, "");
    await patch("s", i, "no-show", {}, 409);
    await ci(i, 200, "s");
    eq(+(await status(i, "CHECKED_IN", 5)).row.arrivedAt, +old);
    await start(i, 200, "s");
    let r = await cr(i, { content: "Đã tắm" }, 201, "s");
    await image(i, r.id, "AFTER", png, "image/png", "s");
    await ready(i, 200, "s");
    await billed(i, 150000);
});
test("AP luồng 2 walk in ngay và đặt trước", async () => {
    await phone("13:00", p2, e2, [1], 0, "walk-in");
    let { id: i } = (
        await api(
            "a",
            "POST",
            prefix + "/walk-in",
            { petId: p2, serviceIds: [1], requestedEmployeeId: e2, immediate: true },
            201,
        )
    ).data;
    eq(+(await status(i, "CONFIRMED", 5)).row.arrivedAt, base);
    await ci(i);
    await start(i);
    await ready(i);
    await billed(i, 150000);
});
test("AP luồng 5 biên no show", async () => {
    let i = await phone();
    await clock(nine + 899999, "t");
    await absent(i, 409);
    await clock(nine + 900000, "");
    await absent(i);
    await status(i, "NO_SHOW", 0);
    eq((await invoices(i)).length, 0);
});
test("AP check-in sai, đến sớm và bắt đầu", async () => {
    let i = await phone();
    await start(i, 409);
    await ci(i, 404, "s");
    await ci(i, 403, "d");
    for (let b of [
        { weight: 5, furType: "SHORT" },
        { weight: 4, furType: "LONG" },
    ])
        await ci(i, 409, "t", b);
    await arrive(i);
    await ci(i);
    await ci(i, 409);
    let s = await status(i, "CHECKED_IN", 4);
    eq(+s.row.startTime, nine);
    await start(i, 409);
    await clock(nine, "");
    await start(i, 403, "a");
    await start(i, 403, "c");
    await start(i, 404, "s");
    await start(i);
    await start(i, 409);
    await status(i, "IN_PROGRESS", 4);
});
test("AP hai ca liền và bắt đầu muộn", async () => {
    let i = await phone("11:30");
    await ci(i);
    await clock(nine + 157 * minute, "t");
    await start(i);
    let s = await status(i, "IN_PROGRESS", 5);
    eq(+s.row.startedAt, +s.row.startTime);
    eq(+s.row.endTime - +s.row.startTime, 3600000);
    eq(+s.row.totalPrice, 150000);
});
for (const [name, pet, emp] of [
    ["nhân viên", () => p1, () => e2],
    ["thú cưng", () => p2, () => e1],
])
    test("AP xung đột " + name, async () => {
        let i = await phone();
        await phone("10:00", pet(), emp());
        await clock(nine + minute, "t");
        await ci(i, 409);
        await clock(nine, "t");
        await ci(i);
        await clock(nine + minute);
        await start(i, 409);
        await status(i, "CHECKED_IN", 4);
    });
test("AP hết ca và nghỉ giữa ca", async () => {
    let i = await phone("11:30");
    let shift = await db.Shift.findByPk(2);
    let saved = shift.startTime;
    try {
        await shift.update({ startTime: "12:30:00" });
        await ci(i, 409);
    } finally {
        await shift.update({ startTime: saved });
    }
    await clock(nine + 8.5 * 3600000, "t");
    await ci(i, 409);
});
test("AP đã đến và hủy, đổi giờ, điều chuyển", async () => {
    for (let act of ["cancel", "reschedule", "reassign"]) {
        let i = await phone(act === "cancel" ? "13:00" : act === "reschedule" ? "14:00" : "16:00");
        await arrive(i);
        let input = { reason: "Khách yêu cầu hủy" };
        if (act === "reschedule") input = { time: "15:00", workDate: day(1) };
        if (act === "reassign") {
            let info = await get("a", ap(i, "reassignment-options"), [200, 409]);
            if (info.http === 409) continue;
            input = {
                employeeId: e1,
                expectedHistoryId: info.data.expectedHistoryId,
                approval: { approved: true, channel: "PHONE" },
            };
        }
        let r = await patch("a", i, act, input, [200, 409]);
        let s = await snapshot(i);
        console.log("AUDIT arrival", act, r.http, s.row.arrivedAt, s.row.startTime);
    }
});

test("AP ngày mới phải tiếp nhận được nếu đã cho đổi lịch", async () => {
    let i = await phone();
    await arrive(i);
    let r = await patch("a", i, "reschedule", { workDate: day(1), time: "10:00" }, [200, 409]);
    if (r.http === 200) {
        await clock(nine + dayMs + 3600000, "ta");
        let a = await arrive(i, [200, 409]);
        console.log("AUDIT new day", a.http, a.message);
        await ci(i);
    }
});
async function pricing(work) {
    const row = await db.ServicePrice.findByPk(priceId);
    await row.update({ maxWeight: 5 });
    const high = await db.ServicePrice.create({
        serviceId: 1,
        petTypeId: 1,
        minWeight: 5,
        maxWeight: null,
        furType: "SHORT",
        price: 200000,
        duration: 90,
        status: "ACTIVE",
    });
    const long = await db.ServicePrice.create({
        serviceId: 1,
        petTypeId: 1,
        minWeight: 0,
        maxWeight: null,
        furType: "LONG",
        price: 120000,
        duration: 45,
        status: "ACTIVE",
    });
    try {
        await work(high, long, row);
    } finally {
        await high.destroy({ force: true });
        await long.destroy({ force: true });
        await row.update({ maxWeight: null, price: 150000, duration: 60 });
    }
}
const proposal = async (i, b) => ({
    ...b,
    customerApproved: true,
    quoteVersion: (await quote(i, b)).quoteVersion,
});
test("AP luồng 3 biên giá và tiếp nhận điều chỉnh", () =>
    pricing(async (high) => {
        const i = await phone(),
            pet = (await db.Pet.findByPk(p2)).toJSON(),
            prev = await snapshot(i);
        for (const [weight, furType, cost, dur] of [
            [4, "SHORT", 150000, 60],
            [4.99, "SHORT", 150000, 60],
            [5, "SHORT", 200000, 90],
            [5.01, "SHORT", 200000, 90],
            [4, "LONG", 120000, 45],
        ]) {
            const q = await quote(i, { weight, furType });
            eq(q.proposed.totalPrice, cost);
            eq(q.proposed.totalDuration, dur);
            eq(q.requiresApproval, cost !== 150000);
            eq(q.requiresAvailabilityCheck, dur > 60);
        }
        let b = await proposal(i, { ...normal, weight: 5 });
        await adjust(i, { ...b, quoteVersion: undefined }, 422);
        await adjust(i, { ...b, quoteVersion: "bad" }, 422);
        await adjust(i, { ...b, customerApproved: false }, 422);
        await adjust(i, { ...b, weight: 6 }, 409);
        await high.update({ price: 210000 });
        await adjust(i, b, 409);
        same(await snapshot(i), prev);
        await adjust(i, await proposal(i, { ...normal, weight: 5 }));
        const s = await status(i, "CHECKED_IN", 6);
        same(
            s.history.slice(-2).map((h) => h.action),
            ["PRICE_UPDATED", "STATUS_CHANGED"],
        );
        eq(+s.row.estimatedPrice, 150000);
        eq(+s.details[0].price, 210000);
        eq(s.details[0].duration, 90);
        same((await db.Pet.findByPk(p2)).toJSON(), pet);
        await clock(nine, "");
        await start(i);
        await ready(i);
        await billed(i, 210000);
    }));
test("AP20 không đủ giờ và cập nhật nhiều dịch vụ", () =>
    pricing(async () => {
        let i = await phone("09:00", p2, e2, [1, combo]);
        await phone("10:30", p1, e2);
        let b = await proposal(i, { ...normal, weight: 5 });
        let s = await snapshot(i);
        await adjust(i, b, 409);
        same(await snapshot(i), s);
        await adjust(i, await proposal(i, { ...normal, weight: 4.5 }));
        await status(i, "CHECKED_IN", 6);
    }));
test("AP19 giả thuyết giá mới, đối chiếu mục 01:54 khi đọc kết quả", async () => {
    let i = await phone();
    await quote(i, { ...normal, furType: "LONG" }, 409);
    let price = await db.ServicePrice.findByPk(priceId);
    try {
        await price.update({ price: 170000 });
        let q = await quote(i, normal);
        eq(q.original.totalPrice, 150000);
        console.log("AUDIT AP19", q.proposed.totalPrice);
        eq(q.proposed.totalPrice, 170000);
        console.log(
            "AUDIT same",
            q.requiresApproval,
            (
                await post(
                    i,
                    "check-in-with-adjustment",
                    { ...normal, customerApproved: true, quoteVersion: q.quoteVersion },
                    [200, 409],
                )
            )?.status,
        );
    } finally {
        await price.update({ price: 150000 });
    }
});
test("AP luồng 4 phát sinh, nhật ký, ảnh, hóa đơn", async () => {
    let i = await active();
    let s = await snapshot(i);
    await clock(nine + 10 * minute, "t");
    let b = await offer(i, [x, y]);
    same(await snapshot(i), s);
    await apply(i, { ...b, customerApproved: false }, 422);
    let p = await db.ServicePrice.findOne({ where: { serviceId: x } });
    try {
        await p.update({ price: 55000 });
        await apply(i, b, 409);
    } finally {
        await p.update({ price: 50000 });
    }
    await apply(i, b);
    let u = await status(i, "IN_PROGRESS", 6);
    eq(+u.row.startTime, nine);
    eq(+u.row.estimatedPrice, 150000);
    same(u.details[0], s.details[0]);
    eq(u.history.at(-1).action, "SERVICE_ADDED");
    for (const d of u.details.slice(1)) {
        eq(d.detailType, "ADDITIONAL");
        assert.ok(d.addedBy && d.customerApprovedAt);
    }
    let r = await cr(i);
    await image(i, r.id);
    await ready(i);
    await billed(i, 280000);
    await extra(i, [z], 409);
    await apply(i, b, 409);
    await cr(i, undefined, 409);
    await edit(i, r.id, { content: "edit", expectedRevision: 0 }, 409);
    await image(i, r.id, "AFTER", png, "image/png", "t", 409);
});
test("AP22 trùng combo và dịch vụ", async () => {
    let i = await checked();
    for (const ids of [[1], [combo, x], [x, combo], [combo, other], [dup]])
        await extra(i, ids, 409);
    await apply(i, await offer(i, [combo]));
    await extra(i, [x], 409);
    await clock(nine, "");
    await start(i);
    await ready(i);
    await billed(i, 260000);
});
test("AP22 trạng thái và giờ trống", async () => {
    let i = await phone();
    await extra(i, [x], 409);
    await ci(i);
    await phone("10:30", p1, e2);
    let q = await extra(i, [z]);
    eq(q.canAdd, false);
    assert.ok(q.reason);
    let b = await offer(i, [x]);
    await clock(nine + 16 * minute, "t");
    await apply(i, b, 409);
    await clock(nine, "t");
    await start(i);
    await clock(nine + 61 * minute, "t");
    await extra(i, [x], 409);
});
test("AP22 dịch vụ, giá và danh mục ngừng hoạt động", async () => {
    let i = await checked();
    for (let row of [
        await db.Service.findByPk(x),
        await db.ServicePrice.findOne({ where: { serviceId: x } }),
        await db.ServiceCategory.findByPk(1),
    ]) {
        try {
            await row.update({ status: "INACTIVE" });
            await extra(i, [x], [404, 409]);
        } finally {
            await row.update({ status: "ACTIVE" });
        }
    }
});
test("CR phân quyền, giới hạn UTF8 và lịch sử", async () => {
    let i = await phone();
    await cr(i, undefined, 409);
    await ci(i);
    let r = await cr(i);
    eq(r.revision, 0);
    eq(r.isPublic, false);
    for (const [k, c] of [
        ["a", 403],
        ["d", 403],
        ["s", 404],
    ]) {
        await cr(i, undefined, c, k);
        await edit(i, r.id, { expectedRevision: 0, content: "abc" }, c, k);
    }
    for (let content of ["", "  ", "ắ".repeat(21846)]) await cr(i, { content }, 422);
    await cr(i, { content: "ắ".repeat(21845) });
    await edit(i, r.id, { isPublic: true, expectedRevision: 0 });
    await edit(i, r.id, { content: "abc", expectedRevision: 0 }, 409);
    let v = await edit(i, r.id, { content: "Đã tắm", expectedRevision: 1 });
    eq(v.data.revision, 2);
    let rec = await db.CareRecord.unscoped().findByPk(r.id);
    let h = rec.editHistory;
    if (typeof h === "string") h = JSON.parse(h);
    same(
        h.map((a) => a.revision),
        [0, 1],
    );
    same(
        h.map((a) => a.isPublic),
        [false, true],
    );
    eq(h[0].content, r.content);
    assert.ok(h.every((v) => v.editedBy && v.editedAt));
});
test("CR lịch sử nhiều lịch, quyền xem, phân trang và ảnh", async () => {
    let i = await checked(),
        j = await phone("12:00");
    await ci(j);
    let r = await cr(i, { content: "private" });
    await cr(j, { content: "second", isPublic: true });
    await cr(i, { content: "shared", isPublic: true });
    await image(i, r.id);
    await image(i, r.id, "DURING");
    for (let [path, n] of [
        [ap(i, "care-records"), 2],
        ["/pets/" + p2 + "/care-history", 3],
    ]) {
        for (const k of ["s", "c"]) await get(k, path, 404);
        for (let k of ["a", "t", "d"]) {
            let resp = await get(k, path);
            eq(resp.pagination.totalItems, k === "d" ? n - 1 : n);
            eq(resp.data.length, resp.pagination.totalItems);
            assert.ok(!/editHistory|uploads\/care/.test(JSON.stringify(resp)));
            if (k === "d") assert.ok(!resp.data.some((v) => v.content === "private"));
            else eq(resp.data.find((v) => v.id === r.id).images.length, 2);
            if (k === "t") assert.ok(resp.data.every((v) => v.canEdit && v.revision === 0));
            let p = await get(k, path + "?limit=1&page=1");
            eq(p.data[0].id, resp.data[0].id);
            eq(p.pagination.totalItems, resp.data.length);
        }
        await get("a", path + "?page=0", 422);
    }
    let pet = await db.Pet.findByPk(p2);
    try {
        await pet.destroy();
        await get("d", "/pets/" + p2 + "/care-history");
    } finally {
        await pet.restore();
    }
});
test("CI định dạng, quyền và file bị thiếu", async () => {
    let i = await active(),
        r = await cr(i),
        a = await image(i, r.id);
    let link = a.data.imageEndpoint;
    for (let [type, format] of [
        ["DURING", "jpeg"],
        ["AFTER", "webp"],
    ])
        await image(
            i,
            r.id,
            type,
            await sharp(await png)
                .toFormat(format)
                .toBuffer(),
            "image/" + format,
            "t",
            201,
            "image",
            "a." + format,
        );
    await view(link, "a", 200);
    await view(link, "t", 200);
    await view(link, "d", 404);
    await view(link, "s", 404);
    await edit(i, r.id, { isPublic: true, expectedRevision: 0 });
    await view(link, "d", 200);
    await view(link, "c", 404);
    for (let key of ["appointments", "care-records", "images"])
        await view(link.replace(new RegExp(key + "/[0-9]+"), key + "/99999"), "d", 404);
    await edit(i, r.id, { isPublic: false, expectedRevision: 1 });
    await view(link, "d", 404);
    let row = await db.CareImage.findByPk(a.data.id);
    await view(row.imageUrl, "a", 404);
    await fs.unlink(filePath(row.imageUrl));
    await view(link, "t", 404);
});
test("CI kích thước, loại và dữ liệu lỗi", async () => {
    let i = await checked(),
        r = await cr(i),
        big = await sharp({
            create: { width: 5001, height: 5000, channels: 3, background: "white" },
        })
            .png()
            .toBuffer();
    for (let [type, bytes, mime, k, c, field] of [
        ["X", png, "image/png", "t", 422],
        ["BEFORE", png, "image/png", "s", 404],
        ["BEFORE", png, "image/png", "a", 403],
        ["BEFORE", null, "image/png", "t", 422],
        ["BEFORE", Buffer.alloc(5242881), "image/png", "t", 413],
        ["BEFORE", png, "text/plain", "t", 422],
        ["BEFORE", png, "image/png", "t", 422, "other"],
        ["BEFORE", Buffer.from("not a photo"), "image/png", "t", 422],
        ["BEFORE", big, "image/png", "t", 422],
    ])
        await image(i, r.id, type, bytes, mime, k, c, field);
    eq(await db.CareImage.count(), 0);
});

for (let action of ["arrival", "check-in"])
    test("TX no-show và " + action, async () => {
        let i = await phone();
        await clock(nine + 15 * minute, "t");
        await race(
            patch("t", i, action, action === "arrival" ? {} : normal, [200, 409]),
            absent(i, [200, 409]),
        );
        let s = await snapshot(i);
        eq(s.history.length, 2);
        eq(s.row.status === "NO_SHOW", s.slots.length === 0);
        eq(s.row.arrivedAt === null, s.row.status === "NO_SHOW");
    });
test("TX hai check-in", async () => {
    let i = await phone();
    await race(ci(i, [200, 409]), ci(i, [200, 409]));
    eq((await status(i, "CHECKED_IN", 4)).history.length, 2);
});
test("TX hai bắt đầu", async () => {
    let i = await checked();
    await clock(nine, "");
    await race(start(i, [200, 409]), start(i, [200, 409]));
    eq((await status(i, "IN_PROGRESS", 4)).history.length, 3);
});
for (let mode of ["same", "different"])
    test("TX thêm dịch vụ " + mode, async () => {
        let i = await checked(),
            a = await offer(i, [x]),
            b = mode === "same" ? a : await offer(i, [y]);
        const run = (v) => api("t", "POST", ap(i, "additional-services"), v, [200, 409]);
        await race(run(a), run(b));
        let s = await status(i, "CHECKED_IN", 5);
        eq(s.details.length, 2);
        eq(
            +s.row.totalPrice,
            s.details.reduce((n, d) => n + Number(d.price), 0),
        );
        eq(s.history.filter((h) => h.action === "SERVICE_ADDED").length, 1);
    });
test("TX hai sửa nhật ký", async () => {
    let i = await checked(),
        r = await cr(i);
    const change = (content) => edit(i, r.id, { content, expectedRevision: 0 }, [200, 409]);
    await race(change("Một"), change("Hai"));
    let rec = await db.CareRecord.unscoped().findByPk(r.id);
    eq(
        (typeof rec.editHistory === "string" ? JSON.parse(rec.editHistory) : rec.editHistory)
            .length,
        1,
    );
});
for (let mode of ["invoice", "add", "edit", "image"])
    test("TX hoàn thành đồng thời " + mode, async () => {
        let i = await active(),
            r = await cr(i),
            b = await offer(i, [x]),
            codes = [200, 409];
        let second = () =>
            mode === "invoice"
                ? ready(i, codes)
                : mode === "add"
                  ? api("t", "POST", ap(i, "additional-services"), b, codes)
                  : mode === "edit"
                    ? edit(i, r.id, { content: "Mới", expectedRevision: 0 }, codes)
                    : image(i, r.id, "AFTER", png, "image/png", "t", [201, 409]);
        let [other, finish] = await Promise.all([second(), ready(i, codes)]);
        if (mode === "invoice") same([other.http, finish.http].sort(), codes);
        else if (finish.http === 409) await ready(i);
        await billed(i, mode === "add" && other.http === 200 ? 200000 : 150000);
        eq(
            (await db.CareRecord.findByPk(r.id)).content,
            mode === "edit" && other.http === 200 ? "Mới" : "Chăm sóc",
        );
        eq(await db.CareImage.count(), mode === "image" && other.http === 201 ? 1 : 0);
        eq(((await list()) ?? []).length - (prior ?? []).length, await db.CareImage.count());
        await ready(i, 409);
        await edit(i, r.id, { content: "Late", expectedRevision: 0 }, 409);
    });
async function failAt(model, hook, work, code) {
    let hit = false;
    model.addHook(hook, "fault15", () => {
        hit = true;
        throw Object.assign(new Error("Part15 simulated fault"), { original: { code } });
    });
    try {
        await work();
        assert.ok(hit);
    } finally {
        model.removeHook(hook, "fault15");
    }
}
for (let [model, hook] of [
    ["AppointmentHistory", "afterCreate"],
    ["Invoice", "afterCreate"],
    ["ReservedSlot", "afterBulkCreate"],
    ["AppointmentDetail", "afterUpdate"],
])
    test("TX rollback " + model, () =>
        pricing(async () => {
            let i = model === "AppointmentDetail" ? await phone() : await active();
            let s = await snapshot(i);
            await failAt(db[model], hook, async () => {
                if (model === "ReservedSlot") await apply(i, await offer(i, [x]), 500);
                else if (model === "AppointmentDetail")
                    await adjust(i, await proposal(i, { ...normal, weight: 5 }), 500);
                else await ready(i, 500);
            });
            same(await snapshot(i), s);
            eq((await invoices(i)).length, 0);
            eq(db.sequelize.connectionManager.pool.using, 0);
        }),
    );
for (let code of ["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"])
    test("TX mô phỏng " + code, async () => {
        let i = await active(),
            s = await snapshot(i);
        await failAt(db.Invoice, "beforeCreate", () => ready(i, 409), code);
        same(await snapshot(i), s);
        await ready(i);
        await billed(i, 150000);
    });
test("TX file khi DB lỗi và mất xác nhận commit", async () => {
    let i = await checked(),
        r = await cr(i);
    let files = (await list()) ?? [];
    await failAt(db.CareImage, "beforeCreate", () =>
        image(i, r.id, "BEFORE", png, "image/png", "t", 500),
    );
    same((await list()) ?? [], files);
    const orig = Sequelize.Transaction.prototype.commit;
    let hit = false;
    db.CareImage.addHook("afterCreate", "simulateAck", (row, { transaction }) => {
        transaction.commit = async function () {
            await orig.call(this);
            hit = true;
            throw Error("Part15 lost commit acknowledgement");
        };
    });
    try {
        await image(i, r.id, "BEFORE", png, "image/png", "t", 500);
        assert.ok(hit);
        let rec = await db.CareImage.findOne();
        await fs.access(filePath(rec.imageUrl));
    } finally {
        db.CareImage.removeHook("afterCreate", "simulateAck");
    }
});
test("INVOICE đúng giờ, sớm, muộn, mã duy nhất và nhận lịch mới", async () => {
    let i = await active(),
        j = await phone("11:00"),
        s = await snapshot(j);
    await clock(nine + 60 * minute, "ta");
    await ready(i);
    let inv = await billed(i, 150000);
    same(await snapshot(j), s);
    await ci(j);
    await clock(nine + 120 * minute, "t");
    await start(j);
    await clock(nine + 190 * minute, "ta");
    await ready(j);
    let second = await billed(j, 150000);
    assert.notEqual(inv.invoiceCode, second.invoiceCode);
    await assert.rejects(
        db.Invoice.create({
            appointmentId: j,
            invoiceCode: inv.invoiceCode,
            totalAmount: 150000,
            status: "UNPAID",
            createdBy: 5,
        }),
        { name: "SequelizeUniqueConstraintError" },
    );
    let next = (
        await api(
            "a",
            "POST",
            prefix + "/walk-in",
            { petId: p2, serviceIds: [1], requestedEmployeeId: e2, immediate: true },
            201,
        )
    ).data.id;
    await ci(next);
    await start(next);
    await ready(next);
    await billed(next, 150000);
});
test("INVOICE sai tiền, thời lượng và thiếu đồng ý", async () => {
    let i = await active();
    await apply(i, await offer(i, [x]));
    let d = await db.AppointmentDetail.findOne({
        where: { appointmentId: i, detailType: "ADDITIONAL" },
    });
    for (let changes of [
        { price: 10000 },
        { price: 50000, duration: 45 },
        { duration: 15, customerApprovedAt: null },
    ]) {
        await d.update(changes, { validate: false });
        let s = await snapshot(i);
        await ready(i, 409);
        same(await snapshot(i), s);
        eq((await invoices(i)).length, 0);
    }
});
test("INVOICE quyền và trạng thái", async () => {
    let i = await phone();
    await ready(i, 409);
    await ci(i);
    await ready(i, 409);
    await clock(nine, "");
    await start(i);
    await ready(i, 403, "a");
    await ready(i, 403, "d");
    await ready(i, 404, "s");
    await ready(i);
    await billed(i, 150000);
});
test("REG kiểm tra giả thuyết chặn khóa, nghỉ việc, xóa và đổi ca", async () => {
    let i = await active();
    let emp = await db.Employee.findByPk(e2);
    let shift = await db.EmployeeSchedule.findOne({
        where: { employeeId: e2, workDate: day(0), shiftId: 1 },
    });
    try {
        for (let [route, body] of [
            ["/employees/" + e2 + "/status", { status: "INACTIVE" }],
            ["/employee-schedules/" + shift.id + "/status", { status: "OFF" }],
            ["/pets/" + p2, null],
            ["/users/" + emp.userId + "/status", { status: "LOCKED" }],
        ])
            await api("a", body ? "PATCH" : "DELETE", route, body ?? undefined, 409);
    } finally {
        await db.User.update({ status: "ACTIVE" }, { where: { id: emp.userId } });
        await db.Employee.update({ status: "ACTIVE" }, { where: { id: e2 } });
        await shift.update({ status: "WORKING" });
    }
});
test("REG JOB01 không đổi trạng thái chăm sóc", async () => {
    let i = await checked();
    await sweep();
    await status(i, "CHECKED_IN", 4);
    await clock(nine, "");
    await start(i);
    await sweep();
    await status(i, "IN_PROGRESS", 4);
    await ready(i);
    await sweep();
    await billed(i, 150000);
});

test("REG khóa khi có lịch: đo tác động và mở lại", async () => {
    const i = await active(),
        emp = await db.Employee.findByPk(e2);
    const path = "/users/" + emp.userId + "/status";
    try {
        const r = await api("a", "PATCH", path, { status: "LOCKED" }, [200, 409]);
        console.log("AUDIT lock", r.http);
        if (r.http === 200) {
            await ready(i, 403);
            await status(i, "IN_PROGRESS", 4);
        }
    } finally {
        await api("a", "PATCH", path, { status: "ACTIVE" });
    }
    await ready(i);
    await billed(i, 150000);
});
test("REG giữ giá gốc cùng bậc theo tài liệu 01 mục giá", async () => {
    let i = await phone(),
        price = await db.ServicePrice.findByPk(priceId);
    try {
        await price.update({ price: 170000 });
        let q = await quote(i, { weight: 4.1, furType: "SHORT" });
        eq(q.original.totalPrice, 150000);
        eq(q.proposed.totalPrice, 150000);
        eq(q.requiresApproval, false);
    } finally {
        await price.update({ price: 150000 });
    }
});
test("REG kiểm tra thành phần sau đổi combo", async () => {
    let i = await phone("09:00", p2, e2, [combo]);
    await ci(i);
    let part = await db.ComboService.findOne({ where: { comboId: combo, serviceId: x } });
    await part.destroy({ force: true });
    try {
        await db.ComboService.create({ comboId: combo, serviceId: z });
        let a = await api(
            "t",
            "POST",
            ap(i, "additional-services/estimate"),
            { serviceIds: [x] },
            [200, 409],
        );
        let b = await api(
            "t",
            "POST",
            ap(i, "additional-services/estimate"),
            { serviceIds: [z] },
            [200, 409],
        );
        console.log("AUDIT combo", a.http, b.http);
        eq(+(await snapshot(i)).row.totalPrice, 110000);
    } finally {
        await db.ComboService.destroy({ where: { comboId: combo, serviceId: z }, force: true });
        await db.ComboService.create({ comboId: combo, serviceId: x });
    }
});
test("DB khởi động, đếm router và health", async () => {
    let r = await fetch(url + "/health");
    eq(r.status, 200);
    let counts = {};
    function walk(stack) {
        for (const l of stack) {
            if (l.route) {
                for (let m of Object.keys(l.route.methods))
                    if (m !== "_all") counts[m] = (counts[m] || 0) + 1;
            } else if (l.handle?.stack) walk(l.handle.stack);
        }
    }
    walk((await import("../../src/routes/index.js")).default.stack);
    console.log("AUDIT routes", JSON.stringify(counts));
    eq(
        Object.values(counts).reduce((n, x) => n + x, 0),
        108,
    );
});
test("REG models và hai bài kiểm thử cần dữ liệu riêng", async () => {
    const origin = new URL(url).origin;
    let { spawn } = await import("node:child_process");
    let body = booking(p1, 6, "09:00");
    for (let type of ["models", "appointment-booking", "appointment-online"]) {
        const env = { ...process.env };
        delete env.NODE_TEST_CONTEXT;
        let child = spawn(
            process.execPath,
            [
                "--input-type=module",
                "-e",
                `const raw=fetch;globalThis.fetch=(u,o)=>raw(u.replace('http://localhost:5000','${origin}'),o);await import('./tests/integration/${type}.test.js')`,
            ],
            {
                env: {
                    ...env,
                    BOOKING_TEST_INPUT: JSON.stringify({ userId: 2, ...body }),
                    AP02_INPUT: JSON.stringify(body),
                    AP02_TOKEN: tokens.c,
                },
                windowsHide: true,
            },
        );
        let out = "";
        for (let stream of [child.stdout, child.stderr]) stream.on("data", (d) => (out += d));
        let [code] = await once(child, "close");
        console.log(
            "AUDIT legacy",
            type,
            code,
            out.match(/# pass \d+|All model tests passed|error: .*/g),
        );
        eq(code, 0);
        assert.ok(/# pass 1|All model tests passed/.test(out));
    }
});
test("AP chủ thú cưng và cân nặng thực tế", async () => {
    let i = await phone(),
        pet = await db.Pet.findByPk(p2),
        owner = pet.customerId;
    try {
        await pet.update({ customerId: customerId });
        await ci(i, 409);
    } finally {
        await pet.update({ customerId: owner });
    }
    await ci(i);
    try {
        await pet.update({ furType: "LONG" });
        let q = await extra(i, [x]);
        eq(q.additional.totalPrice, 50000);
    } finally {
        await pet.update({ furType: "SHORT" });
    }
});
test("CR nhiều thú cưng cùng khách và lịch đã trả", async () => {
    let i = await active(),
        r = await cr(i, { content: "shared", isPublic: true }),
        pet = await db.Pet.findByPk(p1),
        owner = pet.customerId;
    try {
        await pet.update({ customerId: (await db.Pet.findByPk(p2)).customerId });
        eq((await get("d", "/pets/" + p1 + "/care-history")).data.length, 0);
        await ready(i);
        await db.Appointment.update(
            { status: "COMPLETED", completedAt: new Date() },
            { where: { id: i } },
        );
        await edit(i, r.id, { expectedRevision: 0, content: "chỉnh sửa" }, 409);
        await cr(i, undefined, 409);
    } finally {
        await pet.update({ customerId: owner });
    }
});
test("TX khóa dòng thực tế và thời hạn chờ", async () => {
    let i = await active();
    let lock = await db.sequelize.transaction();
    let changed = new Set();
    const hook = async (c) => {
        changed.add(c);
        await new Promise((resolve, reject) =>
            c.query("SET SESSION innodb_lock_wait_timeout=1", (e) => (e ? reject(e) : resolve())),
        );
    };
    try {
        await db.Appointment.findByPk(i, { transaction: lock, lock: lock.LOCK.UPDATE });
        db.sequelize.addHook("afterPoolAcquire", "part15timeout", hook);
        await ready(i, 409);
    } finally {
        db.sequelize.removeHook("afterPoolAcquire", "part15timeout");
        await lock.rollback();
        for (let c of changed)
            await new Promise((r) => c.query("SET SESSION innodb_lock_wait_timeout=DEFAULT", r));
    }
    eq((await invoices(i)).length, 0);
    await ready(i);
    await billed(i, 150000);
});

test("REG CB01 chặn đổi thành phần combo đang phục vụ", async () => {
    const i = await phone("09:00", p2, e2, [combo]);
    await ci(i);
    await api("a", "PUT", "/services/" + combo + "/components", { serviceIds: [y, z] }, 409);
    await extra(i, [x], 409);
});
test("DB khởi động server thật và kết nối MariaDB", async () => {
    const { spawn } = await import("node:child_process"),
        net = await import("node:net");
    const s = net.createServer();
    s.listen(0, "127.0.0.1");
    await once(s, "listening");
    const port = s.address().port;
    await new Promise((r) => s.close(r));
    const child = spawn(process.execPath, ["src/server.js"], {
        windowsHide: true,
        env: { ...process.env, PORT: String(port) },
    });
    let msg = "";
    child.stdout.on("data", (d) => (msg += d));
    child.stderr.on("data", (d) => (msg += d));
    try {
        for (
            let n = 0;
            n < 100 && !msg.includes("Server: http://localhost:") && child.exitCode === null;
            n++
        )
            await new Promise((r) => setTimeout(r, 100));
        assert.ok(msg.includes("Server: http://localhost:"));
        eq((await fetch("http://127.0.0.1:" + port + "/api/v1/health")).status, 200);
        console.log("AUDIT version", (await adminDB.query("select version() as v"))[0][0].v);
    } finally {
        if (child.exitCode === null) {
            child.kill();
            await once(child, "close");
        }
    }
});
test("AP điều chỉnh không ảnh hưởng pet và bổ sung dùng cân nặng của lịch", () =>
    pricing(async () => {
        let i = await phone();
        await adjust(i, await proposal(i, { ...normal, weight: 5 }));
        let p = await db.ServicePrice.findOne({ where: { serviceId: x } });
        await p.update({ minWeight: 5 });
        try {
            eq((await extra(i, [x])).additional.totalPrice, 50000);
            eq(+(await db.Pet.findByPk(p2)).weight, 4);
        } finally {
            await p.update({ minWeight: 0 });
        }
    }));
test("CI tác giả, ảnh sai đuôi và cache", async () => {
    let i = await checked(),
        r = await cr(i);
    let record = await db.CareRecord.findByPk(r.id);
    await record.update({ employeeId: e1 });
    await image(i, r.id, "BEFORE", png, "image/png", "t", 404);
    await edit(i, r.id, { content: "test", expectedRevision: 0 }, 404);
    await record.update({ employeeId: e2 });
    await image(
        i,
        r.id,
        "BEFORE",
        Buffer.from("fake jpeg"),
        "image/jpeg",
        "t",
        422,
        "image",
        "sample.jpg",
    );
    let res = await image(
        i,
        r.id,
        "BEFORE",
        png,
        "image/png",
        "t",
        [201, 422],
        "image",
        "sample.txt",
    );
    console.log("AUDIT suffix", res.http);
});
test("TX deadlock thực trên hai dòng tạm và giải phóng kết nối", async () => {
    const a = await db.sequelize.transaction(),
        b = await db.sequelize.transaction();
    const lock = (tx, id) => db.Pet.findByPk(id, { transaction: tx, lock: tx.LOCK.UPDATE });
    try {
        await lock(a, p1);
        await lock(b, p2);
        const rs = await Promise.allSettled([lock(a, p2), lock(b, p1)]);
        let rejected = rs.filter((v) => v.status === "rejected");
        eq(rejected.length, 1);
        eq(rejected[0].reason.original.code, "ER_LOCK_DEADLOCK");
    } finally {
        for (const tx of [a, b]) if (!tx.finished) await tx.rollback();
    }
    eq(db.sequelize.connectionManager.pool.using, 0);
});
