"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("appointment_details", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            appointment_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "appointments",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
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

            service_name: {
                type: Sequelize.STRING(200),
                allowNull: false,
            },

            price: {
                type: Sequelize.DECIMAL(12, 0),
                allowNull: false,
            },

            duration: {
                type: Sequelize.SMALLINT.UNSIGNED,
                allowNull: false,
            },

            detail_type: {
                type: Sequelize.ENUM(
                    "ORIGINAL",
                    "ADDITIONAL"
                ),
                allowNull: false,
                defaultValue: "ORIGINAL",
            },

            added_by: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            customer_approved_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            note: {
                type: Sequelize.TEXT,
                allowNull: true,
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

        await queryInterface.addIndex("appointment_details", {
            fields: ["appointment_id", "service_id"],
            unique: true,
            name: "uq_appointment_service",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("appointment_details");
    },
};