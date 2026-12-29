// Điều kiện dùng chung để xác định mức giá dịch vụ hợp lệ
export const priceSource = `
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