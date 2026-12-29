// PetCare 12.11 - Kiểm thử bảng giá dịch vụ
// --audit chỉ đọc dữ liệu bảng giá hiện tại
// --run thực hiện kiểm thử trên database tạm

import assert from "node:assert/strict";

import { randomUUID } from "node:crypto";

import mysql from "mysql2/promise";

import { QueryTypes } from "sequelize";

import {
    sequelize,
    ServiceCategory,
    Service,
    PetType,
    ServicePrice,
} from "../../src/models/index.js";

import {
    createPrice,
    updatePrice,
} from "../../src/modules/service-price/service-price.service.js";

// Danh sách các bảng cần thiết cho quá trình kiểm thử
const tables = [
    "pet_types",
    "service_categories",
    "services",
    "service_prices",
];

// Tạo tên database kiểm thử ngẫu nhiên
const testDb =
    "pc_price_test_" + randomUUID().replaceAll("-", "");

// Lấy cấu hình database hiện tại
const config = sequelize.config;

const source = config.database;

// Kiểm tra cấu trúc và dữ liệu bảng giá bằng truy vấn chỉ đọc
async function audit() {
    // Kiểm tra các bảng có sử dụng InnoDB hay không
    const engines = await sequelize.query(
        `
        SELECT
            TABLE_NAME AS tableName,
            ENGINE AS engine
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME IN (:tables)
        `,
        {
            replacements: { tables },
            type: QueryTypes.SELECT,
        }
    );

    // Kiểm tra khóa duy nhất của bảng giá
    const indexes = await sequelize.query(
        `
        SELECT
            INDEX_NAME AS name,
            GROUP_CONCAT(
                COLUMN_NAME
                ORDER BY SEQ_IN_INDEX
            ) AS cols
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'service_prices'
        AND NON_UNIQUE = 0
        GROUP BY INDEX_NAME
        `,
        {
            type: QueryTypes.SELECT,
        }
    );

    // Tìm các mức giá có dữ liệu không hợp lệ
    const invalid = await sequelize.query(
        `
        SELECT
            id,
            service_id,
            min_weight,
            max_weight,
            price,
            duration
        FROM service_prices
        WHERE min_weight < 0
        OR max_weight <= min_weight
        OR price < 0
        OR duration <= 0
        OR MOD(duration, 15) <> 0
        `,
        {
            type: QueryTypes.SELECT,
        }
    );

    // Tìm những mức giá có khoảng cân nặng bị chồng
    const overlaps = await sequelize.query(
        `
        SELECT
            a.service_id,
            a.pet_type_id,
            a.fur_type,
            a.id AS id_a,
            a.status AS status_a,
            b.id AS id_b,
            b.status AS status_b
        FROM service_prices a
        JOIN service_prices b
            ON a.id < b.id
            AND a.service_id = b.service_id
            AND a.pet_type_id = b.pet_type_id
            AND a.fur_type = b.fur_type
            AND (
                a.max_weight IS NULL
                OR a.max_weight > b.min_weight
            )
            AND (
                b.max_weight IS NULL
                OR b.max_weight > a.min_weight
            )
        ORDER BY a.id, b.id
        `,
        {
            type: QueryTypes.SELECT,
        }
    );

    // Đếm tổng số mức giá hiện tại
    const [count] = await sequelize.query(
        `
        SELECT COUNT(*) AS total
        FROM service_prices
        `,
        {
            type: QueryTypes.SELECT,
        }
    );

    console.log("Số mức giá đã kiểm tra", count.total);

    // Hiển thị dữ liệu sai nếu có
    if (invalid.length) {
        console.table(invalid);
    }

    // Hiển thị các mức giá chồng khoảng nếu có
    if (overlaps.length) {
        console.table(overlaps);
    }

    // Kiểm tra số lượng bảng
    assert.equal(
        engines.length,
        tables.length,
        "Thiếu bảng, kiểm tra migration"
    );

    // Kiểm tra Engine từng bảng
    for (const row of engines) {
        assert.equal(
            row.engine,
            "InnoDB",
            "Kiểm tra engine bảng " + row.tableName
        );
    }

    // Kiểm tra sự tồn tại của khóa duy nhất ghép
    assert.ok(
        indexes.some(
            (item) =>
                item.cols ===
                "service_id,pet_type_id,fur_type,min_weight"
        ),
        "Thiếu UNIQUE ghép trên bảng giá"
    );

    // Không được tồn tại dữ liệu sai điều kiện
    assert.equal(
        invalid.length,
        0,
        "Có mức giá sai điều kiện"
    );

    // Không được tồn tại các khoảng cân nặng bị chồng
    assert.equal(
        overlaps.length,
        0,
        "Có các mức giá chồng khoảng"
    );

    console.log("[PASS] Cấu trúc và dữ liệu bảng giá");
}

// Thực hiện hai giao dịch đồng thời trên hai kết nối riêng biệt
async function race(first, second) {
    const gate = Promise.withResolvers();

    const connections = new Set();

    // Giới hạn thời gian chờ đồng bộ giữa hai giao dịch
    const timer = setTimeout(
        () => gate.resolve(),
        5000
    );

    const hook = "priceRace";

    // Đợi cả hai giao dịch trước khi thực hiện khóa dịch vụ
    Service.addHook(
        "beforeFind",
        hook,
        async (options) => {
            assert.ok(
                options.transaction,
                "Thiếu transaction khi đọc dịch vụ"
            );

            assert.ok(
                options.lock === true ||
                options.lock === "UPDATE",
                "Thiếu khóa cập nhật dịch vụ cha"
            );

            // Lưu kết nối đang được transaction sử dụng
            connections.add(
                options.transaction.connection
            );

            // Cho phép chạy khi đã có đủ hai kết nối
            if (connections.size === 2) {
                gate.resolve();
            }

            await gate.promise;
        }
    );

    try {
        // Thực hiện đồng thời cả hai thao tác
        const results = await Promise.allSettled([
            first(),
            second(),
        ]);

        // Chỉ chấp nhận lỗi xung đột nghiệp vụ 409
        for (const result of results) {
            if (
                result.status === "rejected" &&
                result.reason.statusCode !== 409
            ) {
                throw result.reason;
            }
        }

        // Đảm bảo hai transaction sử dụng hai kết nối riêng
        assert.equal(
            connections.size,
            2,
            "Cần ít nhất 2 kết nối Sequelize"
        );

        return results;
    } finally {
        // Dọn bộ đếm thời gian và hook kiểm thử
        clearTimeout(timer);

        Service.removeHook("beforeFind", hook);
    }
}

// Kiểm tra đúng một giao dịch thành công và một giao dịch bị từ chối
function oneConflict(results) {
    const failed = results.filter(
        (result) => result.status === "rejected"
    );

    assert.equal(
        failed.length,
        1,
        "Phải có đúng một giao dịch bị từ chối"
    );

    assert.equal(
        failed[0].reason.statusCode,
        409
    );

    return results[0].status === "fulfilled";
}

// Đọc lại khoảng cân nặng hiện tại trong database
async function bounds(id) {
    const row = await ServicePrice.findByPk(id);

    return [
        Number(row.minWeight),

        row.maxWeight === null
            ? null
            : Number(row.maxWeight),
    ];
}

// Thực hiện toàn bộ tình huống kiểm thử nghiệp vụ
async function runCases() {
    // Tạo danh mục dịch vụ mẫu
    const category = await ServiceCategory.create({
        name: "Kiểm thử giá",
        status: "ACTIVE",
    });

    // Tạo loại thú cưng chó
    const dog = await PetType.create({
        name: "Chó",
        status: "ACTIVE",
    });

    // Tạo loại thú cưng mèo
    const cat = await PetType.create({
        name: "Mèo",
        status: "ACTIVE",
    });

    // Tạo dịch vụ đơn dùng riêng cho từng nhóm kiểm thử
    async function makeService(name) {
        const row = await Service.create({
            categoryId: category.id,

            name,

            serviceType: "SINGLE",

            status: "ACTIVE",
        });

        return row.id;
    }

    // Tạo mức giá với dữ liệu đầu vào đã qua validation
    function add(
        serviceId,
        minWeight,
        maxWeight,
        changes = {}
    ) {
        return createPrice(serviceId, {
            petTypeId: dog.id,

            furType: "SHORT",

            minWeight,

            maxWeight,

            price: 100000,

            duration: 30,

            ...changes,
        });
    }

    // =====================================================
    // TEST 01 - Kiểm tra các mốc cân nặng
    // =====================================================

    const id = await makeService("Tắm gội");

    // Tạo ba mức giá có khoảng tiếp giáp nhau
    const a = await add(id, 0, 5);

    const b = await add(id, 5, 10);

    const c = await add(id, 10, null);

    // Danh sách cân nặng và mức giá mong đợi
    const weightCases = [
        [4.99, a],
        [5, b],
        [9.99, b],
        [10, c],
        [9999.99, c],
    ];

    // Kiểm tra từng mốc bằng truy vấn độc lập
    for (const [kg, expected] of weightCases) {
        const rows = await sequelize.query(
            `
            SELECT id
            FROM service_prices
            WHERE service_id = ?
            AND pet_type_id = ?
            AND fur_type = 'SHORT'
            AND status = 'ACTIVE'
            AND min_weight <= ?
            AND (
                max_weight IS NULL
                OR max_weight > ?
            )
            `,
            {
                replacements: [
                    id,
                    dog.id,
                    kg,
                    kg,
                ],

                type: QueryTypes.SELECT,
            }
        );

        // Mỗi cân nặng chỉ được khớp đúng một mức giá
        assert.deepEqual(
            rows.map((row) => row.id),
            [expected.id],
            "Sai mốc " + kg + " kg"
        );
    }

    console.log(
        "[PASS] 5 mốc cân nặng và hai khoảng tiếp giáp"
    );

    // =====================================================
    // TEST 02 - Kiểm tra các khoảng cân nặng bị chồng
    // =====================================================

    const overlapCases = [
        [0, 5],
        [1, 3],
        [4, 8],
        [3, 12],
        [11, 15],
        [2, null],
    ];

    // Tất cả khoảng bị chồng phải bị từ chối
    for (const [min, max] of overlapCases) {
        await assert.rejects(
            add(id, min, max),
            {
                statusCode: 409,
            }
        );
    }

    // Cho phép cùng khoảng cân nặng nhưng khác loại lông
    const otherFur = await add(
        id,
        0,
        5,
        {
            furType: "LONG",
        }
    );

    // Cho phép cùng khoảng cân nặng nhưng khác loại thú cưng
    const otherPet = await add(
        id,
        0,
        5,
        {
            petTypeId: cat.id,
        }
    );

    // Không cho phép đổi loại lông gây chồng khoảng
    await assert.rejects(
        updatePrice(otherFur.id, {
            furType: "SHORT",
        }),
        {
            statusCode: 409,
        }
    );

    // Không cho phép đổi loại thú cưng gây chồng khoảng
    await assert.rejects(
        updatePrice(otherPet.id, {
            petTypeId: dog.id,
        }),
        {
            statusCode: 409,
        }
    );

    // Chỉ được tồn tại năm mức giá hợp lệ
    assert.equal(
        await ServicePrice.count({
            where: {
                serviceId: id,
            },
        }),
        5
    );

    console.log(
        "[PASS] 6 kiểu giao khoảng và tách nhóm loại thú cưng, loại lông"
    );

    // =====================================================
    // TEST 03 - Kiểm tra cập nhật từng trường
    // =====================================================

    // Chỉ cập nhật giá tiền
    await updatePrice(b.id, {
        price: 150000,
    });

    // Đảm bảo khoảng cân nặng không thay đổi
    assert.deepEqual(
        await bounds(b.id),
        [5, 10]
    );

    // Không cho phép cận dưới bằng cận trên
    await assert.rejects(
        updatePrice(b.id, {
            minWeight: 10,
        }),
        {
            statusCode: 422,
        }
    );

    // Không cho phép bỏ giới hạn trên gây chồng khoảng
    await assert.rejects(
        updatePrice(b.id, {
            maxWeight: null,
            price: 1,
        }),
        {
            statusCode: 409,
        }
    );

    // Đảm bảo giá tiền không bị thay đổi khi cập nhật thất bại
    assert.equal(
        Number(
            (await ServicePrice.findByPk(b.id)).price
        ),
        150000
    );

    // Thiết lập cận trên cho mức giá cuối
    await updatePrice(c.id, {
        maxWeight: 20,
    });

    // Bỏ giới hạn cận trên
    await updatePrice(c.id, {
        maxWeight: null,
    });

    // Kiểm tra giá trị null được lưu chính xác
    assert.deepEqual(
        await bounds(c.id),
        [10, null]
    );

    // Ngừng áp dụng mức giá
    await updatePrice(b.id, {
        status: "INACTIVE",
    });

    // Mức giá INACTIVE vẫn tham gia kiểm tra chồng khoảng
    await assert.rejects(
        add(id, 6, 8),
        {
            statusCode: 409,
        }
    );

    // Kích hoạt lại mức giá
    await updatePrice(b.id, {
        status: "ACTIVE",
    });

    assert.equal(
        (await ServicePrice.findByPk(b.id)).status,
        "ACTIVE"
    );

    console.log(
        "[PASS] PATCH từng trường, cận null và trạng thái INACTIVE"
    );

    // =====================================================
    // TEST 04 - Kiểm tra rollback
    // =====================================================

    // Giả lập lỗi sau khi câu lệnh UPDATE đã được thực hiện
    ServicePrice.addHook(
        "afterUpdate",
        "priceRollback",
        () => {
            throw new Error("TEST_ROLLBACK");
        }
    );

    try {
        // Cố tình cập nhật giá và phát sinh lỗi
        await assert.rejects(
            updatePrice(b.id, {
                price: 999,
            }),
            /TEST_ROLLBACK/
        );
    } finally {
        // Gỡ hook sau khi thực hiện kiểm thử
        ServicePrice.removeHook(
            "afterUpdate",
            "priceRollback"
        );
    }

    // Giá cũ phải được giữ nguyên sau rollback
    assert.equal(
        Number(
            (await ServicePrice.findByPk(b.id)).price
        ),
        150000
    );

    console.log(
        "[PASS] Rollback sau khi đã ghi UPDATE"
    );

    // =====================================================
    // TEST 05 - Hai Admin cùng tạo mức giá đầu tiên
    // =====================================================

    const emptyId = await makeService(
        "Thêm đồng thời"
    );

    // Hai khoảng mới có phần giao nhau
    const firstWon = oneConflict(
        await race(
            () => add(emptyId, 0, 5),

            () => add(emptyId, 4, 8)
        )
    );

    // Truy vấn lại dữ liệu sau hai transaction
    const rows = await ServicePrice.findAll({
        where: {
            serviceId: emptyId,
        },
    });

    // Chỉ một mức giá được tạo
    assert.equal(rows.length, 1);

    // Kiểm tra đúng khoảng của giao dịch thành công
    assert.deepEqual(
        await bounds(rows[0].id),

        firstWon
            ? [0, 5]
            : [4, 8]
    );

    console.log(
        "[PASS] Hai lần tạo mức giá đầu tiên, đúng một lỗi 409"
    );

    // =====================================================
    // TEST 06 - Hai Admin cùng sửa hai mức giá
    // =====================================================

    const editId = await makeService(
        "Sửa đồng thời"
    );

    // Tạo hai mức giá có khoảng trống ở giữa
    const left = await add(editId, 0, 4);

    const right = await add(editId, 6, 10);

    // Hai cập nhật sẽ gây giao khoảng nếu cùng thành công
    const leftWon = oneConflict(
        await race(
            () =>
                updatePrice(left.id, {
                    maxWeight: 5.5,
                }),

            () =>
                updatePrice(right.id, {
                    minWeight: 5,
                })
        )
    );

    // Kiểm tra mức giá bên trái
    assert.deepEqual(
        await bounds(left.id),

        leftWon
            ? [0, 5.5]
            : [0, 4]
    );

    // Kiểm tra mức giá bên phải
    assert.deepEqual(
        await bounds(right.id),

        leftWon
            ? [6, 10]
            : [5, 10]
    );

    console.log(
        "[PASS] Hai lần sửa gây giao khoảng, giữ nguyên dòng bị từ chối"
    );

    // =====================================================
    // TEST 07 - Cập nhật đồng thời hai trường khác nhau
    // =====================================================

    const pair = await race(
        () =>
            updatePrice(b.id, {
                price: 175000,
            }),

        () =>
            updatePrice(b.id, {
                duration: 60,
            })
    );

    // Cả hai giao dịch đều phải thành công
    assert.ok(
        pair.every(
            (result) => result.status === "fulfilled"
        )
    );

    const saved = await ServicePrice.findByPk(b.id);

    // Đảm bảo cả hai thay đổi đều được lưu
    assert.deepEqual(
        [
            Number(saved.price),
            saved.duration,
        ],
        [
            175000,
            60,
        ]
    );

    console.log(
        "[PASS] Cập nhật đồng thời hai trường riêng biệt"
    );

    // =====================================================
    // TEST 08 - Hai khoảng tiếp giáp được tạo đồng thời
    // =====================================================

    const adjacentId = await makeService(
        "Hai khoảng tiếp giáp"
    );

    const adjacent = await race(
        () => add(adjacentId, 0, 5),

        () => add(adjacentId, 5, null)
    );

    // Hai khoảng tiếp giáp đều hợp lệ
    assert.ok(
        adjacent.every(
            (result) => result.status === "fulfilled"
        )
    );

    // Database phải có đủ hai mức giá
    assert.equal(
        await ServicePrice.count({
            where: {
                serviceId: adjacentId,
            },
        }),
        2
    );

    console.log(
        "[PASS] Hai lần tạo hợp lệ đồng thời đều thành công"
    );

    // =====================================================
    // TEST 09 - Một Admin thêm giá, một Admin cập nhật giá
    // =====================================================

    const mixedId = await makeService(
        "Thêm và sửa đồng thời"
    );

    const orig = await add(
        mixedId,
        0,
        4
    );

    // Thêm và cập nhật đồng thời gây chồng khoảng
    const added = oneConflict(
        await race(
            () => add(mixedId, 5, 10),

            () =>
                updatePrice(orig.id, {
                    maxWeight: 6,
                })
        )
    );

    // Kiểm tra khoảng cân nặng của mức giá ban đầu
    assert.deepEqual(
        await bounds(orig.id),

        added
            ? [0, 4]
            : [0, 6]
    );

    // Kiểm tra số lượng mức giá sau giao dịch
    assert.equal(
        await ServicePrice.count({
            where: {
                serviceId: mixedId,
            },
        }),

        added ? 2 : 1
    );

    console.log(
        "[PASS] Tạo và sửa đồng thời, đúng một lỗi 409"
    );

    // =====================================================
    // TEST 10 - Kích hoạt lại mức giá cũ bị chồng
    // =====================================================

    const legacyId = await makeService(
        "Dữ liệu cũ"
    );

    // Tạo mức giá đang hoạt động
    await add(legacyId, 0, 5);

    // Giả lập dữ liệu cũ bị chồng trong database kiểm thử
    const old = await ServicePrice.create({
        serviceId: legacyId,

        petTypeId: dog.id,

        furType: "SHORT",

        minWeight: 4,

        maxWeight: 8,

        price: 125000,

        duration: 45,

        status: "INACTIVE",
    });

    // Không cho phép kích hoạt mức giá đang bị chồng
    await assert.rejects(
        updatePrice(old.id, {
            status: "ACTIVE",
        }),
        {
            statusCode: 409,
        }
    );

    // Mức giá phải giữ nguyên trạng thái INACTIVE
    assert.equal(
        (await ServicePrice.findByPk(old.id)).status,
        "INACTIVE"
    );

    // Sửa lại khoảng cân nặng hợp lệ
    await updatePrice(old.id, {
        minWeight: 5,
    });

    // Kích hoạt lại sau khi sửa
    await updatePrice(old.id, {
        status: "ACTIVE",
    });

    assert.equal(
        (await ServicePrice.findByPk(old.id)).status,
        "ACTIVE"
    );

    console.log(
        "[PASS] Từ chối bật lại mức giá bị chồng, cho phép sau khi sửa cận"
    );

    // Kiểm tra toàn bộ dữ liệu sau khi hoàn thành các bài test
    await audit();
}

// Tạo môi trường database riêng biệt để thực hiện kiểm thử
async function runIsolated() {
    // Chỉ cho phép chạy kiểm thử ghi trên MySQL cục bộ
    assert.ok(
        [
            "127.0.0.1",
            "localhost",
            "::1",
        ].includes(config.host),

        "Chỉ chạy kiểm thử ghi trên MySQL cục bộ"
    );

    // Kiểm tra tên database nguồn
    assert.match(
        source,
        /^[A-Za-z0-9_]+$/
    );

    // Đảm bảo database nguồn và database kiểm thử khác nhau
    assert.notEqual(source, testDb);

    // Kiểm tra cấu hình kết nối
    assert.ok(
        !sequelize.options.replication,

        "Cần kết nối MySQL cục bộ đơn"
    );

    // Tạo kết nối riêng để quản lý database kiểm thử
    const admin = await mysql.createConnection({
        host: config.host,

        port: config.port || 3306,

        user: config.username,

        password: config.password,

        database: source,
    });

    // Đánh dấu database tạm đã được tạo hay chưa
    let created = false;

    try {
        // Chỉ lấy cấu trúc bảng từ database dự án
        const statements = [];

        for (const table of tables) {
            const [rows] = await admin.query(
                "SHOW CREATE TABLE ??",
                [table]
            );

            const ddl = rows[0]["Create Table"];

            // Kiểm tra đúng tên bảng cần sao chép
            assert.ok(
                ddl?.startsWith(
                    "CREATE TABLE `" + table + "`"
                ),

                "Sai bảng " + table
            );

            // Kiểm tra bảng sử dụng InnoDB
            assert.match(
                ddl,
                /ENGINE=InnoDB/i,

                "Cần InnoDB cho " + table
            );

            statements.push(ddl);
        }

        // Tạo database kiểm thử với tên ngẫu nhiên
        await admin.query(
            "CREATE DATABASE ?? CHARACTER SET utf8mb4",
            [testDb]
        );

        created = true;

        console.log("Database tạm", testDb);

        // Chuyển kết nối quản lý sang database kiểm thử
        await admin.query(
            "USE ??",
            [testDb]
        );

        // Tạo các bảng theo đúng cấu trúc database dự án
        for (const ddl of statements) {
            await admin.query(ddl);
        }

        // Chuyển kết nối Sequelize sang database kiểm thử
        sequelize.addHook(
            "beforeConnect",
            "priceTestDb",
            (options) => {
                options.database = testDb;
            }
        );

        // Kiểm tra chính xác database đang được kết nối
        const [actual] = await sequelize.query(
            "SELECT DATABASE() AS db",
            {
                type: QueryTypes.SELECT,
            }
        );

        // Dừng kiểm thử nếu kết nối sai database
        assert.equal(
            actual.db,
            testDb,

            "Dừng do kết nối sai database"
        );

        // Bắt đầu chạy các bài kiểm thử
        await runCases();
    } finally {
        try {
            // Đóng toàn bộ kết nối Sequelize
            await sequelize.close();
        } finally {
            try {
                // Chỉ xóa database tạm do chính lần chạy này tạo
                if (created) {
                    await admin.query(
                        "DROP DATABASE ??",
                        [testDb]
                    );

                    console.log(
                        "Đã dọn database tạm",
                        testDb
                    );
                }
            } finally {
                // Đóng kết nối quản lý database
                await admin.end();
            }
        }
    }
}

// Xác định chế độ chạy kiểm thử
async function main() {
    const mode = process.argv[2];

    // Chạy kiểm thử nghiệp vụ trên database riêng
    if (mode === "--run") {
        await runIsolated();

        console.log(
            "[PASS] Hoàn thành kiểm thử bảng giá 12.11"
        );

        return;
    }

    try {
        // Chỉ kiểm tra dữ liệu trên database hiện tại
        if (mode === "--audit") {
            console.log(
                "Đang kiểm tra chỉ đọc",
                source
            );

            await audit();
        } else {
            console.log(
                "Chọn --audit để rà dữ liệu hoặc --run để kiểm thử cô lập."
            );
        }
    } finally {
        // Đóng kết nối sau khi kiểm tra
        await sequelize.close();
    }
}

// Xử lý lỗi phát sinh trong quá trình kiểm thử
main().catch((error) => {
    console.error(
        "[FAIL]",
        error.code || error.name,
        error.message
    );

    process.exitCode = 1;
});