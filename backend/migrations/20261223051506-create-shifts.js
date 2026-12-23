"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("shifts", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            name: {
                type: Sequelize.STRING(100),
                allowNull: false,
                unique: true,
            },

            start_time: {
                type: Sequelize.TIME,
                allowNull: false,
            },

            end_time: {
                type: Sequelize.TIME,
                allowNull: false,
            },

            description: {
                type: Sequelize.TEXT,
                allowNull: true,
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

            deleted_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("shifts");
    },
};