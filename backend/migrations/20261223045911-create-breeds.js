"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("breeds", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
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

            name: {
                type: Sequelize.STRING(100),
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
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        await queryInterface.addIndex("breeds", {
            fields: ["pet_type_id", "name"],
            unique: true,
            name: "uq_breeds_pet_type_name",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("breeds");
    },
};