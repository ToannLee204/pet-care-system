import { QueryTypes } from "sequelize";

import {
    sequelize,
    Pet,
} from "../../models/index.js";

import {
    priceSource,
} from "../service-price/service-price.query.js";

// Lấy thú cưng thuộc phạm vi khách hàng được phép truy cập
export function findPet(
    petId,
    customerWhere,
    transaction
) {
    return Pet.findOne({
        where: {
            id: petId,
        },

        attributes: [
            "id",
            "customerId",
            "name",
            "weight",
            "furType",
        ],

        include: [
            {
                association: "customer",

                required: true,

                attributes: [],

                where: customerWhere,
            },

            {
                association: "breed",

                required: true,

                attributes: [
                    "id",
                    "status",
                    "petTypeId",
                ],

                include: [
                    {
                        association: "petType",

                        required: true,

                        attributes: [
                            "id",
                            "name",
                            "status",
                        ],
                    },
                ],
            },
        ],

        transaction,
    });
}

// Lấy các dịch vụ được chọn và liên kết thành phần combo
export function findSelection(ids, transaction) {
    return sequelize.query(
        `
        SELECT
            s.id,

            s.name,

            s.service_type AS serviceType,

            cs.service_id AS componentId,

            cc.id AS activeCategoryId

        FROM services s

        JOIN service_categories c
            ON c.id = s.category_id

        LEFT JOIN combo_services cs
            ON cs.combo_id = s.id

        LEFT JOIN services child
            ON child.id = cs.service_id

            AND child.service_type = 'SINGLE'

            AND child.status = 'ACTIVE'

            AND child.deleted_at IS NULL

        LEFT JOIN service_categories cc
            ON cc.id = child.category_id

            AND cc.status = 'ACTIVE'

            AND cc.deleted_at IS NULL

        WHERE s.id IN (:ids)

        AND s.status = 'ACTIVE'

        AND s.deleted_at IS NULL

        AND c.status = 'ACTIVE'

        AND c.deleted_at IS NULL

        ORDER BY s.id, cs.service_id
        `,
        {
            replacements: {
                ids,
            },

            type: QueryTypes.SELECT,

            transaction,
        }
    );
}

// Tra bảng giá phù hợp với thú cưng cho toàn bộ dịch vụ được chọn
export function findPrices(
    ids,
    pet,
    transaction
) {
    return sequelize.query(
        `
        SELECT
            p.service_id AS serviceId,
            p.price,
            p.duration,
            p.min_weight AS minWeight,
            p.max_weight AS maxWeight
        ${priceSource}

        AND p.service_id IN (:ids)
        `,
        {
            replacements: {
                ids,

                petTypeId: pet.breed.petTypeId,

                furType: pet.furType,

                weight: Number(pet.weight),
            },

            type: QueryTypes.SELECT,

            transaction,
        }
    );
}