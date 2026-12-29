import { QueryTypes } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

// Điều kiện truy vấn các mức giá được phép công khai
const priceSource = `
    FROM service_prices p

    JOIN pet_types pt
        ON pt.id = p.pet_type_id
        AND pt.status = 'ACTIVE'

    WHERE p.status = 'ACTIVE'

    AND p.price >= 0

    AND p.duration > 0

    AND MOD(p.duration, 15) = 0

    AND p.min_weight >= 0

    AND (
        p.max_weight IS NULL
        OR p.max_weight > p.min_weight
    )

    AND NOT EXISTS (
        SELECT 1
        FROM service_prices x

        WHERE x.service_id = p.service_id

        AND x.pet_type_id = p.pet_type_id

        AND x.fur_type = p.fur_type

        AND x.id <> p.id

        AND x.status = 'ACTIVE'

        AND (
            x.max_weight IS NULL
            OR x.max_weight > p.min_weight
        )

        AND (
            p.max_weight IS NULL
            OR p.max_weight > x.min_weight
        )
    )

    AND (
        :petTypeId IS NULL
        OR p.pet_type_id = :petTypeId
    )

    AND (
        :furType IS NULL
        OR p.fur_type = :furType
    )

    AND (
        :weight IS NULL

        OR (
            p.min_weight <= :weight

            AND (
                p.max_weight IS NULL
                OR p.max_weight > :weight
            )
        )
    )
`;

// Điều kiện chung để một dịch vụ được phép công khai
const catalog = `
    FROM services s

    JOIN service_categories c
        ON c.id = s.category_id

    JOIN (
        SELECT
            p.service_id,

            MIN(p.price) AS minPrice,

            MAX(p.price) AS maxPrice

        ${priceSource}

        GROUP BY p.service_id

    ) rates
        ON rates.service_id = s.id

    WHERE s.status = 'ACTIVE'

    AND s.deleted_at IS NULL

    AND c.status = 'ACTIVE'

    AND c.deleted_at IS NULL

    AND (
        s.service_type = 'SINGLE'

        OR (
            s.service_type = 'COMBO'

            AND EXISTS (
                SELECT 1

                FROM combo_services cs

                LEFT JOIN services child
                    ON child.id = cs.service_id

                    AND child.service_type = 'SINGLE'

                    AND child.status = 'ACTIVE'

                    AND child.deleted_at IS NULL

                LEFT JOIN service_categories cc
                    ON cc.id = child.category_id

                    AND cc.status = 'ACTIVE'

                    AND cc.deleted_at IS NULL

                WHERE cs.combo_id = s.id

                GROUP BY cs.combo_id

                HAVING COUNT(*) >= 2

                AND COUNT(cc.id) = COUNT(*)
            )
        )
    )
`;

// Danh sách trường được phép trả về cho người dùng
const fields = `
    s.id,

    s.name,

    s.description,

    s.image,

    s.service_type AS serviceType,

    c.id AS categoryId,

    c.name AS categoryName,

    rates.minPrice,

    rates.maxPrice
`;

// Thực hiện truy vấn dữ liệu với tham số đã được kiểm tra
function select(sql, params, transaction) {
    return sequelize.query(sql, {
        type: QueryTypes.SELECT,

        transaction,

        replacements: {
            petTypeId: null,

            furType: null,

            weight: null,

            ...params,
        },
    });
}

// Thực hiện đếm tổng bản ghi và lấy dữ liệu phân trang
async function page(
    sql,
    order,
    params,
    transaction
) {
    // Đếm tổng số bản ghi thỏa mãn điều kiện
    const [total] = await select(
        `
        SELECT COUNT(*) AS n
        FROM (
            ${sql}
        ) results
        `,
        params,
        transaction
    );

    // Lấy dữ liệu của trang hiện tại
    const rows = await select(
        `
        ${sql}

        ORDER BY ${order}

        LIMIT :limit

        OFFSET :offset
        `,
        params,
        transaction
    );

    return {
        rows,

        count: Number(total.n),
    };
}

// PU01 - Lấy danh mục có dịch vụ được phép công khai
export function categories(params, transaction) {
    return page(
        `
        SELECT
            id,
            name,
            description,
            image

        FROM service_categories

        WHERE id IN (
            SELECT s.category_id

            ${catalog}
        )
        `,
        "name, id",
        params,
        transaction
    );
}

// PU02 - Lấy danh sách dịch vụ đơn và combo công khai
export function services(params, transaction) {
    return page(
        `
        SELECT ${fields}

        ${catalog}

        AND (
            :search = ''
            OR INSTR(s.name, :search) > 0
        )

        AND (
            :categoryId IS NULL
            OR s.category_id = :categoryId
        )

        AND (
            :serviceType IS NULL
            OR s.service_type = :serviceType
        )
        `,
        "s.name, s.id",
        {
            search: "",

            categoryId: null,

            serviceType: null,

            ...params,
        },
        transaction
    );
}

// PU03 và PU04 - Tìm dịch vụ được phép công khai theo ID
export async function findPublicService(
    id,
    transaction
) {
    const [row] = await select(
        `
        SELECT ${fields}

        ${catalog}

        AND s.id = :id
        `,
        {
            id,
        },
        transaction
    );

    return row;
}

// Lấy danh sách dịch vụ thành phần của combo hợp lệ
export function components(id, transaction) {
    return select(
        `
        SELECT
            s.id,
            s.name,
            s.image

        FROM combo_services cs

        JOIN services s
            ON s.id = cs.service_id

        WHERE cs.combo_id = :id

        ORDER BY s.name, s.id
        `,
        {
            id,
        },
        transaction
    );
}

// PU04 - Lấy bảng giá công khai của dịch vụ
export function prices(params, transaction) {
    return page(
        `
        SELECT
            p.pet_type_id AS petTypeId,

            pt.name AS petTypeName,

            p.fur_type AS furType,

            p.min_weight AS minWeight,

            p.max_weight AS maxWeight,

            p.price,

            p.duration

        ${priceSource}

        AND p.service_id = :id
        `,
        "p.pet_type_id, p.fur_type, p.min_weight, p.id",
        params,
        transaction
    );
}