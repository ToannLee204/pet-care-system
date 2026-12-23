"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("service_prices", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            service_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "services",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            pet_type_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "pet_types",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            fur_type: {
                type: Sequelize.ENUM(
                    "SHORT",
                    "LONG"
                ),
                allowNull: false,
            },

            min_weight: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: false,
                defaultValue: 0,
            },

            max_weight: {
                type: Sequelize.DECIMAL(6, 2),
                allowNull: true,
            },

            price: {
                type: Sequelize.DECIMAL(12, 0),
                allowNull: false,
            },

            duration: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
            },

            status: {
                type: Sequelize.ENUM(
                    "ACTIVE",
                    "INACTIVE"
                ),
                allowNull: false,
                defaultValue: "ACTIVE",
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal(
                    "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
                ),
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        await queryInterface.addIndex("service_prices", {
            fields: [
                "service_id",
                "pet_type_id",
                "fur_type",
                "min_weight"
            ],
            unique: true,
            name: "uq_service_price_condition",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("service_prices");
    },
};
