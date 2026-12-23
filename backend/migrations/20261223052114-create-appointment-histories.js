"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("appointment_histories", {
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

            changed_by: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            action: {
                type: Sequelize.ENUM(
                    "CREATED",
                    "STATUS_CHANGED",
                    "RESCHEDULED",
                    "REASSIGNED",
                    "SERVICE_ADDED",
                    "PRICE_UPDATED",
                    "EXPIRED"
                ),
                allowNull: false,
            },

            old_status: {
                type: Sequelize.STRING(30),
                allowNull: true,
            },

            new_status: {
                type: Sequelize.STRING(30),
                allowNull: false,
            },

            old_data: {
                type: Sequelize.JSON,
                allowNull: true,
            },

            new_data: {
                type: Sequelize.JSON,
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
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        await queryInterface.addIndex("appointment_histories", {
            fields: ["appointment_id", "created_at"],
            name: "idx_appointment_history_time",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("appointment_histories");
    },
};